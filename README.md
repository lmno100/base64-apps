# base64-apps

Small web apps that live **inside** one link. The base64 is the URL: no server and no install. Paste it into an address bar and the app runs.

Open `index.html` for the **builder**. It has an editor, a live preview, a size meter, a QR maker, an unpacker and PIN and fingerprint locks, and it comes loaded with these apps:

| App | URL length | One QR code? | Source |
|---|---|---|---|
| Loose balloons, AR toys for children | 32,774 | no | `apps/balloons.html` |
| Wren is typing, camera horror game | 76,386 | no | `src/wren/` |
| What's that?, live object cut-outs | 62,498 | no | `apps/looker.html` |
| Go find it, camera scavenger hunt | 19,994 | no | `apps/hunt.html` |
| Scratch that, scratch a video like a record | 23,798 | no | `apps/scratch.html` |
| Squawk, walkie-talkie and free Wi-Fi friends | 64,722 | no | `apps/squawk.html` |
| Cantrip, off-grid messages and a spell maker | 60,366 | no | `apps/cantrip.html` |
| Super G, soundboard, video board and drum machine | 40,170 | no | `apps/superg.html` |
| The Endless Library, a hunt through all base64 strings | 45,662 | no | `apps/library.html` |
| Locked Channel, live rooms of base64 video | 39,514 | no | `apps/channel.html` |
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

## Make an app from an idea
Type an idea at the top of the builder and press **Make it**. The builder uses the simplest thing that works, in this order:

| Step | Good for | Example |
|---|---|---|
| 1. Your own words | Pickers, timers, counters, lists you name | "tacos, pizza or sushi", "25 min work, 5 min break, 4 rounds" |
| 2. Facts built in | Basic words in five languages, sums, capitals, common formulas, emoji games, stories | "flashcards for French animals", "7 times table quiz" |
| 3. Wikipedia | Quizzes and cards on most topics | "a quiz about volcanoes" |
| 4. A model | Lists and stories on any topic | "a checklist for painting a room" |

Steps 1 and 2 are instant and work offline. Step 3 sends only the topic to Wikipedia, and the app credits it. **Change this one** handles small changes without a model too: "make it blue", "call it Friday fun", "add nachos".

For step 4 the builder uses the first of these it finds: Gemini Nano in the Android app, Claude in the Claude copy, a writer you downloaded into the page, or Gemini Nano in Chrome on a computer. The in-page writer runs on [Transformers.js](https://github.com/huggingface/transformers.js) and the graphics chip, and nothing is downloaded until you press the button under **AI**:

- **Qwen3 0.6B**, 580 MB, Apache 2.0. Writes lists only.
- **LFM3 1.7B**, 1.1 GB, [LFM Open License](https://huggingface.co/onnx-community/LFM3-1.7B-ONNX), free below 10 million dollars of yearly revenue. Also writes stories. Not tested yet.

Small models invent facts, so they are never asked for any. They also never write code: tested code in `lib/recipes.js` builds every app. The steps live in `lib/draft.js`, `lib/facts.js`, `lib/writer.js` and `lib/local.js`.

### The Android app (experimental)
1. On GitHub open **Actions**, **Android app**, **Run workflow**.
2. When it finishes, open **Releases** on the phone and install `url-apps.apk`. Android asks you to allow installs from the browser. Remove an older version first, because each build is signed with a new key. That also removes apps saved in it.
3. Open it and press **AI**. It says whether the phone has Gemini Nano, and offers the download.

It is a WebView around the same builder, with one bridge to Google's [ML Kit Prompt API](https://developers.google.com/ml-kit/genai/prompt/android). Only the builder page can reach the bridge, not the apps in the preview. Google's [GenAI terms](https://developers.google.com/ml-kit/genai-terms) apply. Camera and microphone apps do not get those permissions in this version.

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

## Six small robots and Robot butler
Two learning games about the AI features Chrome is adding to the web, checked against Chrome's docs in December 2026.

- **Six small robots** (`apps/robots.html`): one short game per API. Beat Sniff at naming a language (Language Detector), guess what a sentence was before Echo translated it round the world (Translator), match summaries to settings (Summarizer), dress a message up or down (Rewriter and Writer), hunt typos (Proofreader), and mould a sentence into a monster with a JSON schema (Prompt API).
- **Robot butler** (`apps/butler.html`): WebMCP, where a page offers tools to AI agents. Five puzzles cover choosing tools, descriptions, input limits, asking before serious actions, and notes that carry hidden orders. Then the house is yours.

Each shows the code behind what you just did. Both work in any browser, because a labelled stand-in plays where the real API is missing. The real ones need an https page or localhost, not a `data:` URL. Language detection, translation, summaries and prompts are in Chrome on computers. The Writer, Rewriter and Proofreader sit behind flags, and WebMCP is an origin trial, which can be tested with `chrome://flags/#enable-webmcp-testing`. On Android the docs list language detection from Chrome 157 and translation from 161.

## Brain workshop
`apps/brain.html` explains [WebNN](https://webmachinelearning.github.io/webnn-intro/), which lets a page run neural networks on the device's own chips. Four games: draw doodles for a trained network to recognise, find the nine numbers behind a picture filter (then point it at your camera), wire a small brain that separates dots, and bet on JavaScript against WebNN in a speed race. Where WebNN is missing, plain JavaScript does the same sums and the page says so. The race then uses recorded times.

WebNN sits behind `chrome://flags/#web-machine-learning-neural-network` in Chrome, and the same name in Edge. Its public trials ended in 2026.

## What's that?
`apps/looker.html`: point the camera at something and it is cut out of the picture, named and explained while you move. Tap a label to follow one thing, **More** for the Spanish name and Wikipedia, and **Menu** for the album, photos and settings. **Snip it** turns it into a sticker for an album you can save as a picture. It also works on a photo.

| Job | Model | Size | Licence |
|---|---|---|---|
| Find 80 everyday things | [D-FINE nano](https://huggingface.co/onnx-community/dfine_n_coco-ONNX) | 15.3 MB | Apache 2.0 |
| Cut one out | [U²-Netp](https://huggingface.co/BritishWerewolf/U-2-Netp) | 4.6 MB | Apache 2.0 |
| Give it a finer name, from 983 | [MobileNetV4 small](https://huggingface.co/onnx-community/mobilenetv4_conv_small.e2400_r224_in1k) | 15.2 MB | Apache 2.0 |

[Transformers.js](https://github.com/huggingface/transformers.js) runs them on the graphics chip through WebGPU, or on the main processor where that is missing. The camera picture never leaves the device. **Look it up** sends one word to Wikipedia. The definitions are inside the page: 80 written by hand with Spanish names, the rest from WordNet through `tools/names/make.py`.

It needs an https page or localhost. A `data:` URL has no camera, and the preview inside a Claude artifact blocks the model download.

## Go find it
`apps/hunt.html`: a scavenger hunt on the same engine. Pick a room, and it names a household thing. Find it and show it to the camera. A find is worth 100 points, up to 100 more for speed and 25 more for each in a row. **Skip** swaps in something else and only ends the row. A game is 8 finds, and each one is cut out for the score page. It can read the names aloud, in English or Spanish.

It uses the finder and the cutter, about 20 MB of models. Knives, phones and anything in the road are never asked for.

Both apps share `lib/sight.js`, which the build copies into them.

## Scratch that
`apps/scratch.html`: record up to 15 seconds with either camera, or choose a video, then drag the picture to scratch it. What you hear is the clip's own sound, forwards and backwards at the speed of your hand, and the picture follows. **Hold to cut** silences the clip like a DJ's fader. **Beat** plays one of four built-in beats underneath. **Record** films the scratch for up to a minute, to save or share.

Clips are kept in the browser with IndexedDB until you delete them. Nothing is uploaded, and it needs no downloads. On a computer: drag with the mouse, hold the arrow keys, Space to stop or play, C to cut.

## Squawk
`apps/squawk.html`: a walkie-talkie for people near you. Hold to talk, one-tap messages you can edit, voice and video messages. Everything goes straight from phone to phone, encrypted. Up to about six people on one channel is a sensible limit, because everyone is joined to everyone.

**Adding someone.** The quickest way comes first, and each one is a tap away.

| Way | What they need | What happens |
|---|---|---|
| They scan me | a camera and internet | One scan with the normal camera app. The link opens Squawk and joins by itself. A whole table can use one code. Six letters do the same if typed |
| Face to face | Squawk open, same Wi-Fi or hotspot | Hold the two screens facing each other. Each reads the other's code. No internet |
| By sound | the same | The phones sing their codes to each other, in under a minute |
| Tap a tag | a phone that reads NFC, and internet | Write your link on a sticker once, from Chrome on Android |
| No app, no internet | any browser, your hotspot | The guest app itself is inside one code or one shared text. It joins by singing. Text only |

Once two people are joined, whoever is in the middle introduces newcomers to the rest.

**Free Wi-Fi friends.** Everybody on one Wi-Fi shows the internet the same address. A fingerprint of that address makes the same room for all of them, with nothing to set up. Pick what is odd about you, let it find who shares the rarest oddity, then find them in the real room: the same sign on both phones, a sonar that gets warmer, and a picture check at the end. Then you are on each other's radio. Strangers only ever see a creature, a list of oddities and ready-made lines.

**No Wi-Fi.** Words as sound, a real voice or tiny video as a flipbook of QR codes, or AirDrop and Quick Share through the phone's own sharing.

**Whisper** writes captions under voice messages, on the phone, or turns speech into words to send by sound. It is off until you turn it on: one download of about 40 MB.

What uses the internet: opening the app the first time, the first second of a link, a tag or the Wi-Fi room (PeerJS's free meeting point, and a public server that tells the phone its own outside address), and the Whisper download. Messages, voice and video never pass through a server.

## Cantrip
`apps/cantrip.html`: how to talk when there is no internet, no tower and no service, taught as a choose-your-own-adventure. Everything cast in the story is real: your own light, sound, camera and radio.

| What lies between you | How | Needs |
|---|---|---|
| Same room | **Sound**: two notes make one letter, spare letters repair damage. About 8 letters a second | a microphone on the hearing side |
| Same Wi-Fi or hotspot | **The wire**: text and voice, browser to browser. The introduction is about 100 letters, carried by copy, code or sound | both on one local network. No internet, no server |
| In sight, out of reach | **Light**: Morse from the screen or torch, read by the other phone's camera | a camera on the reading side |
| They pass by later | **Marks**: a QR code or an NFC tag | any camera, or Chrome on Android for tags |
| Kilometres | **Radio**: text lines to a small radio on USB or Bluetooth | Chrome or Edge, and a radio |

A secret word can lock sound, marks and radio messages (AES-GCM). The wire is always encrypted. Light is always open.

- **SOS** is always one tap away: the call button, your position, an SOS light, a whistle, a card for helpers and a text with your position. It contacts nobody by itself.
- **Make** mixes 35 ingredients into a spell of your own: something that starts it, things that change the message, ways to send it. Say what you want in plain words or pick them. The page weaves the code and shows it, coloured by ingredient. **Evolve** offers three children one step away, and you choose which one lives.
- **Give it away**: a recipe is about 40 letters, so it can be taught to another phone by sound. Or save the spell as one HTML file, or as a link that holds the whole app. Passwords never travel in a recipe, and code written by a stranger arrives switched off.
- **Book** checks 32 browser powers on your device, with a link to MDN for each.

Before you need it: open it once on every phone, add it to the home screen, and fill in the SOS card.

`lib/ether.js` holds the ways to carry a message, `lib/kit.js` what a spell can do with the device, `lib/spells.js` the ingredients and the loom.

## Super G
`apps/superg.html`: a soundboard, a video board and a drum machine. Farts, purge siren, air horn, fahh, bruh, boom and 18 more sounds, plus six short cartoons. Nothing is a recording: every sound and picture is made in code when you tap it.

- **Tweak** any button: pitch in notes with the result in hertz, length without changing pitch, tape speed that changes both, a hertz window, start and end, crunch, echo, wobble and backwards. A button can play once, loop, or play while held. Videos also get eight picture filters. **Surprise me** picks for you.
- **New button** records up to 8 seconds of sound or video, or opens a file. **Save as a new button** copies any button with its changes. Your own are kept in the browser with IndexedDB.
- **Beat** is a 16-step drum machine: eight tracks, four patterns, swing, and any button as an instrument, videos included. **Catch my taps** writes what you tap into the pattern.
- **Drag the screen** to scratch whatever you played last, with the needle from Scratch that.
- **Studio** puts your camera and voice on air beside the board: stacked, side by side or in a corner. **Swap** trades places, and you can swap, mute or change layout in the middle of a recording. Pads, beat and scratching keep working. The eight picture filters work on you too, and Zoom punch jumps with every hit. Your voice goes into the recording and never to the speaker.
- **Record** films the screen and the sound for up to three minutes. Stacked makes a tall 720 by 1280 video, side by side 1280 by 640, corner 720 by 720.

On a computer the pads are on 1 2 3 4, Q W E R, A S D F and Z X C V, and Space starts the beat.

## The Endless Library
`apps/library.html`: reads base64 strings one after another and hangs up the ones that are pictures. Pull the lever for a fresh room, scratch the tickets, and look for all 24 creatures in the field guide. Eight chapters of story open as you go.

**Where the pictures come from.** The 54 header bytes of a small bitmap are exactly 72 base64 letters. Every 128-letter string that starts with them is a picture that browsers can open, whatever the other 56 letters say. One reader also walks through all 16-letter strings, with no starting point given, and finds a real picture about once in 268 million.

**The odds are counted.** `tools/library/odds.c` scored 2^37 random pictures for order: mirrored, joined up, clear at the edge. A ticket shows how many strings you would read to find one as orderly.

| Ticket | At least 1 in |
|---|---|
| Curious | 100 million |
| Rare | 1 billion |
| Treasure | 10 billion |
| Jackpot | 100 billion |

**Every picture has an address.** The walk is a one-to-one shuffle, so it repeats nothing and can be run backwards. Draw something and the app says which shelf it was on.

**WebNN** runs the small network that says what a find looks like, 512 pictures at a time. Without it the same network runs in JavaScript and checks fewer. `tools/library/train.py` trains it from 48 hand-drawn icons.

Search the gallery in plain words: `rare blue crab`, `perfect`, `wild today`. Strings that begin like other kinds of file are logged, and stay hidden until you ask for the cellar in the menu. **Save the library with my finds** writes one HTML file holding the app and the collection.

## Locked Channel
`apps/channel.html`: a live room that fits in a string. Cameras and voices travel as base64 text, from person to person over WebRTC, in a 3D room made with [A-Frame](https://aframe.io) 1.8.0. A channel comes in two forms, both locked with the same PIN:

- **The link**, to this page with the channel locked behind the #. It can watch and go on camera.
- **The string**, a `data:` URL of about 43,000 letters holding the app and the channel. It can only watch, because browsers never give a `data:` page a camera.

**How it goes from nobody to thousands**

| Part | What it does |
|---|---|
| Keeper | The first to arrive holds the room's public name. When they leave, the others race for it |
| Tree | Everyone hangs from someone who came earlier, and sends to at most 4 others (2 on phones) |
| Stage | Four people are sent in full. With more, hands go up in a queue, and the quietest gives way after 45 seconds |
| Crowd | Everyone else is one shared picture, which stays the same size however many are in it |
| Filter | Whoever is above you drops anything from a person who is not on stage. The owner's orders are signed, and everyone who passes messages on checks them |
| Buffer | A slow line skips old pictures and keeps the voice. Everything is shown 0.24 s late, so uneven arrivals come out even |

**Rehearse** fills the room with up to 1,000 pretend people on your own device.

**Know before you use it.** People see the internet address of those they connect to directly. Anyone in the room could record it. Removing someone removes that visit: to keep them out for good, make a new channel. People find each other through the free PeerJS meeting point, which learns that a device joined something but not what, and which may not like thousands arriving at once.

## Apps that work the graphics chip
| App | What it does | Where to turn it down |
|---|---|---|
| The Endless Library | sends small jobs to WebNN from the moment it opens | Menu: **Who looks for likenesses** (off, saving power, full speed, main processor, plain JavaScript), **How often**, and **Race the chips** |
| Scratch that | redraws the turntable | Menu: **Go easy on the graphics chip** |
| Locked Channel | draws the 3D room | Menu: **3D picture** (low, medium, high) |

## The switches these features need
| Feature | Switch |
|---|---|
| Language Detector, Translator, Summarizer, Prompt API | None, in a recent Chrome on a computer |
| Writer | `chrome://flags/#writer-api` |
| Rewriter | `chrome://flags/#rewriter-api` |
| Proofreader | `chrome://flags/#proofreader-api` |
| WebMCP | `chrome://flags/#enable-webmcp-testing` |
| WebNN | `chrome://flags/#web-machine-learning-neural-network` |

Set each to Enabled, then press Relaunch. The apps show which are on, with a Copy button for each address, because pages may not open `chrome://` links. That panel lives in `lib/flags.js`, and the build copies it into the apps. If the Gemini Nano features will not start, look at `chrome://on-device-internals`.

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
