# Campus Connect frontend

React and Vite frontend based on the Stitch design in `../design`. It calls only
`https://campus-connect-3-h861.onrender.com`.

```sh
npm ci
npm run dev
```

Create a deployable build with `npm run build`; Vite writes the static site to
`dist/`. The root `render.yaml` configures this folder as a Render static site,
including a rewrite to `index.html` for client side routes. Connect the Git
repository to Render as a Blueprint to deploy the frontend and the existing
backend services together.

The app uses these public API routes:

- `GET /api/events`
- `GET /api/events/{id}`
- `POST /api/registrations`
- `GET /api/me/registrations?user_id={uuid}`
- `GET /api/events/{id}/registrations`

There is no sign-in or authorization flow. The editable user UUID is a caller
supplied identifier required by the registration endpoints; it is saved in the
browser's local storage. Use a UUID for an existing user in the campus database.

The provided API does not include event creation or aggregate admin reporting,
so those design actions are not exposed in the frontend.
