# servidor/supabase · la historia de la base (ya no hay Supabase en la nube)

Desde el 9/12/2026 la base es propia (`unitytech.uy/base`, en el servidor de Unity Tech). Esta carpeta queda como historia.

- **Los `.sql`** son los cambios de la base en el orden en que se corrieron (ya están todos aplicados en la base propia).
  Un cambio nuevo se escribe acá con su número de versión y se corre en la base propia. **Siempre con sus permisos escritos**
  (`revoke … from public, anon, authenticated` y `grant` a quien corresponda): ver `servidor/propio/LEEME.md`.
- **Las funciones del servidor ya no están acá.** Viven en `servidor/propio/base/funciones/<nombre>/index.ts` y se instalan con
  `bash /srv/unitytech/base/funciones.sh`. Las copias `.ts` que había en esta carpeta eran más viejas que lo publicado y se
  borraron el 12/12 para que nadie arregle una función en el lugar equivocado (quedan en la historia de git).
- `ondi-plano-ia.ts` y `ondi-probar.ts` **nunca se publicaron** (ni en Supabase ni en la base propia), aunque la app de Ondi las
  nombra. Cuando se quieran prender, se pasan a `servidor/propio/base/funciones/` con sus claves.
- `ONDI-LEEME.md` cuenta cómo se puso en marcha Ondi en Supabase: vale como historia, no como instrucciones.
