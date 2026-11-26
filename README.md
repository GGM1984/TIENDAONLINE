# Tienda Online Oficial (Multi-Empresa / Marca Blanca)

Tienda online conectada en tiempo real a tu app de gestión **`app-huevos`** sobre Supabase.
Un mismo código sirve para **HUEVO EXPRESS**, **GM MAYORISTA SAS** y cualquier nueva empresa que despliegues.

## Cómo ejecutarla en local

```bash
npm install
npm run dev
```

Abre `http://localhost:3001` (usa el puerto `3001` para convivir al mismo tiempo con `app-huevos` en el puerto `3000`).

---

## Cómo instalar la Tienda Online para otra empresa (ej: GM MAYORISTA SAS)

1. **Base de datos Supabase del cliente**:
   - Abrí el **SQL Editor** en el proyecto Supabase de esa empresa.
   - Copiá y ejecutá el archivo [`INSTALAR_TIENDA_EN_SUPABASE.sql`](./INSTALAR_TIENDA_EN_SUPABASE.sql) (es seguro y no borra datos).
2. **Despliegue en Vercel (mismo repositorio)**:
   - En Vercel creá un nuevo proyecto importando este mismo repositorio de `TIENDA ONLINE`.
   - Configurá estas variables de entorno en Vercel:
     - `NEXT_PUBLIC_SUPABASE_URL` → URL del Supabase de esa empresa
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY` → Anon Key del Supabase de esa empresa
     - `NEXT_PUBLIC_STORE_NAME` → Ej: `GM MAYORISTA`
     - `NEXT_PUBLIC_STORE_THEME` → Color de marca: `amber`, `blue`, `emerald`, `rose` o `violet`
3. **Conectar dominio propio (ej: `www.tiendasuper.com.ar`)**:
   - Registrá el dominio en [NIC Argentina](https://nic.ar).
   - En Vercel → **Project Settings → Domains** agregá `www.tiendasuper.com.ar` y delegá los DNS en NIC Argentina.
   - En el Supabase de esa empresa → **Authentication → URL Configuration → Redirect URLs** agregá `https://www.tiendasuper.com.ar/auth/callback`.

---

## Activar inicio de sesión con Google (3 pasos por empresa)

1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials), creá una credencial **ID de cliente de OAuth 2.0** (tipo *Aplicación web*) y agregá como **URI de redireccionamiento autorizado**:
   `https://<REF_DE_TU_SUPABASE>.supabase.co/auth/v1/callback`
2. En **Supabase → Authentication → Providers → Google**, activá **Google** y pegá el **Client ID** y **Client Secret**.
3. En **Authentication → URL Configuration → Redirect URLs**, agregá `https://tu-dominio/auth/callback` (y `http://localhost:3001/auth/callback` para pruebas locales).
