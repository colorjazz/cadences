/**
 * Relais vers l'API Gemini. La clé GEMINI_API_KEY reste sur Netlify (jamais envoyée au téléphone).
 * Si FIREBASE_PROJECT_ID est défini, seuls les membres connectés de l'app peuvent l'utiliser.
 */
import { createRemoteJWKSet, jwtVerify } from 'jose';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Méthode non permise' });
  const path = new URL(req.url).pathname.replace(/^\/api\/gemini/, '');
  if (!/^\/models\/[\w.-]+:generateContent$/.test(path)) return json(404, { error: 'Route inconnue' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return json(500, { error: 'GEMINI_API_KEY n’est pas configurée sur Netlify' });

  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (projectId) {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json(401, { error: 'Connexion requise' });
    try {
      await jwtVerify(token, JWKS, { issuer: `https://securetoken.google.com/${projectId}`, audience: projectId });
    } catch {
      return json(401, { error: 'Session expirée' });
    }
  }

  const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: await req.text(),
  });
  return new Response(upstream.body, { status: upstream.status, headers: { 'Content-Type': 'application/json' } });
};

export const config = { path: '/api/gemini/*' };
