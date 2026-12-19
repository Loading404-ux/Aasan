# Plan 3D integration

3D is an optional, read-only view of the same venue and seating plan as 2D. It does not create or reposition 2D objects. In the Plan step, 2D is the default. The 3D bundle loads in the browser only when the user selects **3D**.

## Enable locally

From `frontend/`, install the locked dependencies with `npm ci`, then run:

```sh
NEXT_PUBLIC_ENABLE_3D=true npm run dev
```

Open the app, go to **Plan**, and select **3D**. Use **Entrance** for scenery and **Top** for the placement view. Switch back to **2D** without changing the saved layout or solved plan.

For a production preview, set the flag **when building**:

```sh
NEXT_PUBLIC_ENABLE_3D=true npm run build
npm start
```

Changing `NEXT_PUBLIC_ENABLE_3D` only on the running server does not change the client bundle. Leave it unset, or set it to `false` at build time, for the existing 2D-only view. Do not put secrets in variables prefixed with `NEXT_PUBLIC_`.

The older standalone preview's baked demo layouts and modal controls are not part of the Plan view. Native scenery and styling use the authored venue; unsupported WebGL browsers can stay in 2D.
