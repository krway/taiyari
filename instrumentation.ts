export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.AUTOMATION_DIAGNOSTICS !== 'true') return;
  const { probeGemini, probeInstagram } = await import('./lib/automation/probe');
  const [gemini, instagram] = await Promise.all([probeGemini(), probeInstagram()]);
  console.info('TAIYARI_DIAGNOSTICS', JSON.stringify({gemini, instagram}));
}
