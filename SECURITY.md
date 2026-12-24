# Security Policy

## Supported versions

Security fixes are applied to the latest released version of Trackable Path.

## Reporting a vulnerability

Please report security issues privately through GitHub's **Report a vulnerability**
feature in the **Security** tab of this repository (GitHub Security Advisories).
Avoid opening a public issue for sensitive details until a fix is available.

Please include:

- affected version (shown in the app footer and release tag);
- browser and operating system;
- clear reproduction steps or a minimal proof of concept;
- potential impact.

## Scope

Trackable Path is a static local web app loaded from `file://`. It has no
accounts, no backend, no API keys and no telemetry.

Relevant security topics include:

- unsafe handling of imported `.tproute.json` files or malicious file content;
- script/HTML injection through user-supplied names, addresses or imported fields;
- unintended network requests or local-file access;
- launcher scripts (`Start_Trackable_Path.bat` / `Start_Trackable_Path.sh`).

The public third-party routing, geocoding and tile services listed in
[`NOTICE`](NOTICE) are outside this project's control; report issues with those
services to their respective operators.

## Release verification

Each release includes a portable ZIP and a SHA-256 checksum (`SHA256SUMS.txt`
and the value shown on the release page). Verify the checksum before running
downloaded files.
