const BASE = process.env.API_URL || 'http://localhost:3001';
const j = async (method, path, body, token) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
};
EOF
npm run test:api 2>&1 | tail -20