# [r0whammer.dev](https://r0whammer.dev)

Personal projects and development notes. Open `index.html` directly to preview.
No dependencies, JavaScript, external fonts or analytics.

Edit the project links or add a new `details` element under Notes in
`index.html`. Styles live in `style.css`.

## Cloudflare Pages

Connect the GitHub repository with production branch `main`, repository root
as the working directory and `public` as the output directory. The build
command copies only the files intended for visitors.

```sh
mkdir -p public && cp -R index.html 404.html style.css assets _headers public/
```

Pages applies `_headers` at deployment. Keep automatic JavaScript injection
and Web Analytics disabled. Configure the apex and www in Pages custom domains.
