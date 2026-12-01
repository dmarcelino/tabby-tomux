# Security policy

## Supported versions

Only the latest release of `tabby-tomux` on npm gets security fixes.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: open the [Security tab](https://github.com/dmarcelino/tabby-tomux/security) and choose **Report a vulnerability**, or go straight to [the advisory form](https://github.com/dmarcelino/tabby-tomux/security/advisories/new). Please don't open a public issue for a security problem.

Include the plugin and Tabby versions, your OS, the tmux version on the remote host, and steps to reproduce.

## Scope

This policy covers the plugin's own code in this repository and the package published to npm. tomux runs tmux in control mode on remote hosts over Tabby's SSH, so reports about any of these are especially welcome:

- tmux commands built from profile settings, session names or window names that could inject other commands into the control channel
- keystrokes sent to tmux with `send-keys` that are encoded wrongly, so tmux or the remote shell receives something other than what was typed
- output or window titles from the remote host, parsed from control mode and shown in tab titles, that could break parsing or affect Tabby's UI
- tab recovery attaching a tab to the wrong host, session or window

Report problems in Tabby itself (including its SSH connection), in tmux, or in Angular, RxJS or other packages that Tabby provides, to those projects.

## What to expect

This is a small project maintained in spare time. Reports are handled on a best-effort basis, without a guaranteed response time. You'll hear back on the advisory, and confirmed issues are fixed in a new release and disclosed in a GitHub security advisory.
