# No application auth

Apps have no users, sessions or passwords. They run as private services on a Tailscale network behind a private reverse proxy, and that infrastructure owns networking, routing and access control. App code stays unaware of Tailscale. An App that must face the public internet needs its own decision to add auth.
