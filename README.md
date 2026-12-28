# base64-apps

Small web apps that live **inside** one link. The base64 is the URL: no server and no install. Paste it into an address bar and the app runs.

Open `index.html` for the **builder**. It has an editor, a live preview, a size meter, a QR maker, an unpacker and PIN and fingerprint locks, and it comes loaded with these apps:

| App | URL length | One QR code? | Source |
|---|---|---|---|
| Loose balloons, AR toys for children | 31,514 | no | `apps/balloons.html` |
| Wren is typing, camera horror game | 75,774 | no | `src/wren/` |
| Falling blocks | 2,874 | [yes](dist/qr/blocks.svg) | `apps/blocks.html` |
| Same-link pong, live for two | 3,974 | no | `apps/pong.html` |
| Pong for one QR, live for two | 2,310 | [yes](dist/qr/pong-mini.svg) | `apps/pong-mini.html` |
| Biometric lock | 1,518 | [yes](dist/qr/lock.svg) | `apps/lock.html` |
| Test bench, device and sensor checks | 8,882 | no | `apps/test-bench.html` |
| Starscii for one QR | 2,946 | [yes](dist/qr/starscii-mini.svg) | `apps/starscii-mini.html` |
| Starscii, full | 41,090 | no | `apps/starscii.html` |
| Blank starter | 650 | [yes](dist/qr/blank.svg) | `apps/blank.html` |

The finished URLs are in `dist/*.url.txt`.

## Use it

1. Open a file in `dist/`, copy everything in it, paste it into the address bar and press Enter.
2. To make your own, open `index.html`, pick **Blank starter** and edit.

Clicking a `data:` link does nothing, because browsers block it. Many phone cameras refuse them too. For a code that opens on one scan, host the page and make a QR of its https address. The builder does that as well.

## Install it as an app

Once the project is on https (GitHub Pages works) or on `localhost`, open it in a browser:

- **Chrome or Edge, computer or Android:** press **Install** in the builder, or use the browser's own install button.
- **iPhone or iPad:** Share, then Add to Home Screen.
- **Mac Safari:** File, then Add to Dock.

It gets its own window and icon. After the first visit the builder, every app and the unlock page work offline. Live pong still needs a connection to find the other player, and full Starscii uses plainer fonts offline.

When you publish a new build, the installed app shows an **Update** button and changes only when you press it. On iPhone and iPad the installed app keeps separate storage from Safari, so save your own apps as `.html` before you move over.

A double-clicked `index.html` still works, but browsers cannot install a plain file.

## Commands

Needs Node 20 or later. There is nothing to install.

```
npm start                                   # builder at http://localhost:8080, where passkeys work
npm run build                               # pack every app, rebuild index.html
npm test                                    # compression, QR, relay and size limits
node tools/pack.mjs page.html > url.txt     # pack one page, add --trim or --qr out.svg
node tools/unpack.mjs url.txt > page.html   # read what is inside a URL
node tools/relay.mjs 9000                   # your own pong relay
```

To add an app, put `my-app.html` in `apps/`, add it to `apps/apps.json` and build.

## How same-link pong works

Both browsers turn the whole URL into a room number. The first one in waits under that number on a relay. The second is told the number is taken, so it calls the first. They connect directly over WebRTC, drop the relay and play. The first player's browser runs the game.

- **The same URL is the same room.** Everyone who uses the plain URL from this repo shares one public room. Add a name for a private game: `data:text/html;base64,...#friday-night`.
- The relay is the public PeerJS server by default. To use another, add `~wss://your-relay/` to the end on both sides.
- `tools/relay.mjs` speaks plain `ws://`. Put it behind https for real use. Chrome blocks `data:` pages from reaching a relay on `localhost` or your home network.
- Some office and mobile networks block direct connections. Pong then tries PeerJS's public TURN servers, which may be busy or blocked too.

## PIN lock: the string locks itself

In the builder, press **Lock**, type a master PIN and copy the locked URL. Or use the command line, which also accepts a `data:` URL you already have:

```
PIN=... node tools/lock.mjs dist/blocks.url.txt > locked.txt
```

The app is encrypted inside the URL. Opening it shows a PIN box, and the right PIN turns it into the app. It needs no website and works offline. The builder keeps the PIN in its box until you close the page, so one master PIN can lock app after app.

- **Length is what protects you.** Anyone holding the string can guess on their own computer, so nothing can limit their tries. A random 6-digit PIN lasts hours, 10 digits lasts years against one fast computer, and big attackers have many. For anything that matters, use five or more random words.
- **A forgotten PIN cannot be reset.** Keep your own copy of the code.
- **Changing the PIN makes a new URL.** Old copies still open with the old PIN.
- It hides the contents, not the fact that something is locked. It adds about 3,400 characters, so a locked app does not fit one QR code.
- A `data:` page has no built-in encryption, so the string carries its own: scrypt, ChaCha20 and HMAC-SHA-256. The tests compare each one with Node's. Nobody outside this project has audited it.

## Biometric lock: how a URL asks for a fingerprint

Browsers never show a fingerprint, face or PIN prompt on a `data:` page, because a passkey must belong to a real web address. So a locked URL goes **out** for the check:

1. The locked URL holds your app, encrypted, and the address of your `unlock.html`.
2. Opening it sends the browser there, with the encrypted app after the `#`. Browsers do not send that part to the server.
3. The device checks you by fingerprint, face or PIN, whichever it is set up for. The passkey then releases a secret that decrypts the app (the WebAuthn PRF extension).
4. The app starts in a sandboxed frame. It locks again when you press the button or stay away for five minutes.

**Set it up:** host `unlock.html` on GitHub Pages, or run `npm start` to try it. In the builder pick an app, press **Lock**, check the address and press **Set up the lock**. You can also lock a single https link.

Know the limits:

- **Set a recovery phrase.** Without one, losing the passkey means losing the app. A passkey also stops working if `unlock.html` moves to another domain.
- It opens on devices that have that passkey, so your synced devices may work and other people's will not. To share an app, share the phrase.
- The device decides between fingerprint, face and PIN. A page cannot demand one of them.
- It needs a browser and passkey store with PRF support. Without it, you can lock with the phrase only.
- Anyone holding the URL can guess phrases for as long as they like, so use a long one.
- It protects the app's contents. It is not a login: no server knows who opened it, and a link behind the lock is still an open link to anyone who learns it.
- Whoever controls the site that hosts `unlock.html` could change it to steal what you unlock. Host it yourself. On `github.io`, all your Pages projects share one address.

## Loose balloons

Realistic toys floating in your room, for young children. No reading is needed.

- **Toys:** air balloons, helium balloons on real strings, foil hearts and stars, bubbles, a beach ball, wobbly jelly, berries, and Tumble the pet, who chases, eats, naps and can be lifted by three balloons.
- **Ways to play:** poke, throw, stroke, tug a string, hold a balloon until it pops, wave at the camera, blow at the microphone, shake the phone. There are 14 stickers to find.
- **Three kinds of view, picked by what the device can do:** toys over the camera picture on any phone or computer; toys that stay put as the phone turns, using its motion sensors; and walk-around AR through WebXR, where the browser offers it (Chrome on many Android phones, not iPhones). Without a camera there is a drawn playroom.
- Pictures and sound stay on the device. There are no ads, accounts, purchases or links.
- In a raw `data:` URL the camera, microphone and motion are locked, so it plays in the drawn room.

## Wren is typing

You video-chat with Wren over your own camera picture. Something else keeps taking over the phone, and you win her back with puzzles. One of three beasts is picked for each game, there are 12 puzzles, and each beast has three endings.

- **Play it from a hosted https page**, `apps/wren.html`. In a raw `data:` URL the camera and microphone are locked, so a drawn figure stands in and the camera and noise puzzles are skipped.
- Picture, voice and messages stay in the page. A two second voice sample is kept in memory so the beast can play it back, and it is gone when the game ends.
- If Chrome already has its on-device model, Wren uses it for some small talk. The game never downloads it.
- Calm mode removes flashes and shaking. Exit and Escape always work. Typing something that sounds like real distress ends the game at once and answers plainly.
- `src/wren/` holds the parts: camera effects, sound, sensors, puzzles, script and the page that directs them. `npm run build` joins them.

## Test bench: locked and unlocked

A `data:` page is not a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts), so browsers hide the camera, microphone, location and most sensors from it. The bench reports those as Locked. Open `apps/test-bench.html` over https, for example on GitHub Pages, and the same file can test them.

## Put it on GitHub Pages

Push to `main`, then in the repo choose **Settings > Pages > Source: GitHub Actions**. The included workflow tests, builds and publishes. The builder becomes the home page and every app is at `/apps/<name>.html`.

## Safety

A `data:` URL is a program. Unpack one from a stranger and read it before you run it.

## More

- `pwa/`: the source of the manifest and offline worker. `build.mjs` writes the final files.
- [docs/PROCESS.md](docs/PROCESS.md): how this was made, step by step
- [docs/RFCS.md](docs/RFCS.md): the standards in the stack
- [THIRD_PARTY.md](THIRD_PARTY.md): credits and outside services

MIT licence.
