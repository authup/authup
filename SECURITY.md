# Security Policy

## Reporting a vulnerability

Please do not report a vulnerability in a public issue, pull request or discussion.

Report it privately, in one of two ways:

- **GitHub**: [open a private report](https://github.com/authup/authup/security/advisories/new). Only you and the
  maintainers can read it.
- **E-mail**: contact@tada5hi.net

Please include, as far as you know it:

- the affected version, package or endpoint
- the steps to reproduce it, or a proof of concept
- what an attacker gains, and what they need for it (an account, a permission, a certain configuration)

Test only against your own installation, and never against accounts or data of other people.

## What happens next

1. We check the report and tell you whether we can confirm it.
2. We prepare the fix without describing the vulnerability in public.
3. We release the fix, then publish a [security advisory](https://github.com/authup/authup/security/advisories) with the
   affected versions and what operators have to do.

We name you in the advisory if you want that. Please keep the vulnerability private until the advisory is published.

## Supported versions

Security fixes are released for the latest version only. While Authup is in beta, that is the latest
`1.0.0-beta` release. The [upgrade notes](https://authup.org/guide/deployment/upgrading) list what each release requires.

## Not a vulnerability

- The default password of the `admin` user and the default secret of the `system` client. Both are meant to be changed, see the
  [server configuration](https://authup.org/guide/deployment/configuration-server-core).
- The output of a scanner without a way to exploit it in Authup.
