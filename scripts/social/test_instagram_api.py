import unittest
from unittest.mock import patch
from instagram_api import Instagram, InstagramError

class PublisherTests(unittest.TestCase):
    def setUp(self):
        self.calls=[]
        def transport(method,path,params):
            self.calls.append((method,path,params))
            return {"status_code":"FINISHED"} if method=="GET" else {"id":"123"}
        self.client=Instagram("test-token","42","v23.0",transport)

    def test_reel(self):
        self.assertEqual(self.client.create_reel("https://example.org/video.mp4","caption"),"123")
        self.assertEqual(self.calls[0],("POST","42/media",{"media_type":"REELS","video_url":"https://example.org/video.mp4","caption":"caption"}))

    def test_disabled(self):
        with patch.dict("os.environ",{"INSTAGRAM_PUBLISH_ENABLED":"false"}):
            with self.assertRaises(InstagramError): self.client.publish("123")
        self.assertEqual(self.calls,[])

    def test_enabled(self):
        with patch.dict("os.environ",{"INSTAGRAM_PUBLISH_ENABLED":"true"}):
            self.assertEqual(self.client.publish("123"),"123")
        self.assertEqual(self.calls[-1],("POST","42/media_publish",{"creation_id":"123"}))

    def test_reject_http(self):
        with self.assertRaises(ValueError): self.client.create_reel("http://example.org/a","")
        self.assertEqual(self.calls,[])

    def test_carousel(self):
        self.client.create_carousel(["11","12"],"caption")
        self.assertEqual(self.calls[0][2]["children"],"11,12")

    def test_not_ready(self):
        client=Instagram("test-token","42","v23.0",lambda *args:{"status_code":"IN_PROGRESS"})
        with patch.dict("os.environ",{"INSTAGRAM_PUBLISH_ENABLED":"true"}):
            with self.assertRaises(InstagramError): client.publish("123")

if __name__=="__main__": unittest.main()
