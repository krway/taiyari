"""Official Instagram publishing primitives. No implicit publication or POST retries."""
import json
import os
import re
import urllib.request
import urllib.parse
import urllib.error

class InstagramError(RuntimeError):
    pass

class Instagram:
    def __init__(self, token, account_id, version, transport=None):
        if not token or not re.fullmatch(r"[0-9]+",account_id) or not re.fullmatch(r"v[0-9]+\\.0",version):
            raise ValueError("Missing or invalid Instagram configuration")
        self.token, self.account_id, self.version = token, account_id, version
        self.transport = transport or self._request

    @classmethod
    def from_env(cls):
        return cls(os.environ["INSTAGRAM_ACCESS_TOKEN"],os.environ["INSTAGRAM_USER_ID"],os.environ["INSTAGRAM_API_VERSION"])

    def _request(self, method, path, params):
        url = f"https://graph.instagram.com/{self.version}/{path}"
        data = urllib.parse.urlencode(params)
        if method == "GET": url += "?" + data
        req = urllib.request.Request(url, data=data.encode() if method=="POST" else None, method=method, headers={"Authorization":"Bearer "+self.token})
        try:
            with urllib.request.urlopen(req,timeout=30) as response:
                result=json.loads(response.read(1000000))
        except urllib.error.HTTPError as exc:
            raise InstagramError(f"Instagram HTTP {exc.code}; reconcile before retrying writes") from None
        except (OSError,ValueError):
            raise InstagramError("Instagram response unavailable; reconcile before retrying writes") from None
        if not isinstance(result,dict) or "error" in result: raise InstagramError("Instagram request failed")
        return result

    @staticmethod
    def _id(result):
        value=result.get("id")
        if not isinstance(value,str) or not value.isdigit(): raise InstagramError("Missing remote ID; reconcile before retry")
        return value

    @staticmethod
    def _url(url):
        p=urllib.parse.urlsplit(url)
        if p.scheme!="https" or not p.hostname or p.username or p.password: raise ValueError("HTTPS media URL required")
        return url

    def account(self):
        return self.transport("GET","me",{"fields":"user_id,username"})

    def create_reel(self, video_url, caption):
        return self._id(self.transport("POST",self.account_id+"/media",{"media_type":"REELS","video_url":self._url(video_url),"caption":caption}))

    def create_image(self, image_url, caption="", child=False):
        params={"image_url":self._url(image_url)}
        if child: params["is_carousel_item"]="true"
        else: params["caption"]=caption
        return self._id(self.transport("POST",self.account_id+"/media",params))

    def create_story(self, image_url):
        return self._id(self.transport("POST",self.account_id+"/media",{"media_type":"STORIES","image_url":self._url(image_url)}))

    def create_carousel(self, children, caption):
        if not 2<=len(children)<=10 or any(not isinstance(x,str) or not x.isdigit() for x in children): raise ValueError("Expected 2–10 numeric child IDs")
        return self._id(self.transport("POST",self.account_id+"/media",{"media_type":"CAROUSEL","children":",".join(children),"caption":caption}))

    def status(self, container):
        if not container.isdigit(): raise ValueError("Invalid container")
        return self.transport("GET",container,{"fields":"status_code"}).get("status_code")

    def publish(self, container):
        if os.environ.get("INSTAGRAM_PUBLISH_ENABLED")!="true": raise InstagramError("Publishing disabled")
        if self.status(container)!="FINISHED": raise InstagramError("Container not ready; do not publish")
        return self._id(self.transport("POST",self.account_id+"/media_publish",{"creation_id":container}))
