# Signing

Android only installs an update over an app signed with the same key. Every APK built on GitHub is signed with the release key, and its version code is the number of commits, so each build installs over the previous one and keeps the data.

**The key never goes in the repo** (`*.jks` is ignored). It lives on the owner's PC, `Documents\keys\tuckr-release.jks` by default, and in the repository secrets. Keep a second copy somewhere safe: without the key and its password, updates over the installed app are no longer possible.

## Secrets

| Secret | Content |
|---|---|
| `KEYSTORE_BASE64` | the `.jks` file in base64 |
| `KEYSTORE_PASSWORD` | password of the file |
| `KEY_ALIAS` | name of the key in the file |
| `KEY_PASSWORD` | password of the key (the same as the file for a PKCS12 key, the default of `keytool`) |

Set or change one with `gh secret set KEYSTORE_PASSWORD`, which asks for the value without showing it. The build checks the key first and fails in seconds when a secret is wrong.

## Coming from the old "Entraînement" app

Tuckr has another package name (`com.prochotte.tuckr`), so it installs next to the old app (`com.perso.entrainement`) without touching it:

1. In the old app, Settings: export the JSON backup.
2. Install Tuckr, then restore that file from its Settings.
3. Check the history, then uninstall the old app. Progress videos are not in the backup: save them first.
