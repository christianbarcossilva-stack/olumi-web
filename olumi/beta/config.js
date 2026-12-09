// Base propia de Unity Tech (Supabase instalado en nuestro servidor, /srv/unitytech/base).
// Los dos son públicos: es seguro que vayan dentro de la app.
// La seguridad la ponen las reglas de acceso del archivo supabase/esquema.sql.
// ⚠️ Nunca pongas acá una "secret key" ni la "service_role".
window.OLUMI_CONFIG = {
  supabaseUrl: 'https://unitytech.uy/base',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk2Nzc2MjcxLCJleHAiOjE5NTQ0NTYyNzF9.shmLgOUfQQS9r0OF-nzg0xttDxnprtPQ5gl8u3bu1sU'
};
