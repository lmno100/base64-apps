# How this was made

The steps, the choices and the mistakes, so the next app is quicker.

## 1. Starscii

**Brief:** rebuild a photo from the neobrutalism.dev stars, with motion, scratch audio and shareable output.

1. Cloned the library, took the 40 SVG paths and drew them on one sheet. They ran from thin spikes to solid blobs. That is what an ASCII ramp needs, so stars sorted by ink became the core idea.
2. Turned every star and letter into a signed distance field. Blending two fields gives a true shape morph, which is how letters become stars.
3. Drew thousands of stars in one WebGL 2 instanced call. Motion and touch physics run in plain JavaScript.
4. Made every motion repeat exactly over five seconds. At 96 beats a minute that is eight beats, so picture and beat loop together.
5. Made scratching from two copies of each sound, one reversed, with playback speed tied to the hand.
6. Drew the default memes from scratch, because famous photo memes belong to other people.

**Mistake:** light colours looked muddy, because thin stars were mostly outline. Fix: vivid colours earn a heavier star.

## 2. The app becomes its own URL

A `data:` URL can hold a whole page, but base64 adds a third to the size, so compression matters.

The trick is one file with two parts:

```
<script>loader</script><!--  then raw DEFLATE bytes
```

The loader fetches `location`, which is the page's own URL, skips itself, inflates the rest and writes the result into the page. Compressed bytes are encoded to base64 once, not twice.

## 3. Fitting one QR code

The largest QR code holds 2,953 bytes. Starscii was rewritten small, then trimmed:

- 6 of the 40 stars, with coordinates rounded
- one letter per name, `with (Math)`, and element ids used as globals
- repeated phrases kept identical, because DEFLATE stores a repeat almost for free

**Mistake:** rounding turned `72.545.102` into `730`. SVG paths can run numbers together, so a rounded number may need a space before it.

**Mistake:** one QR reader failed and it looked as if the code was broken. A second reader read it perfectly. Test with more than one.

## 4. The packer

`lib/pack.js` has its own DEFLATE encoder. It finds every useful match, works out the cheapest path through them, re-prices the symbols from that result and repeats. It beats zlib level 9 on every app here, and the same file runs in Node and in the builder, so both give the same URL.

## 5. Falling blocks, pong and the test bench

- **Pong:** two copies of a static URL share nothing except the URL, so the URL became the meeting point. Hash it, use the hash as a room name, let a relay introduce the players, then connect directly.
- **Test bench:** a `data:` page has no secure origin, so browsers hide most sensors. The bench says Locked instead of pretending a sensor is missing, and the same file works fully on https.

**Mistake:** when a player closed the tab, the other still saw "Live". Fix: four silent seconds count as gone, and the game looks for a player again.

**Found out:** Chrome blocks a `data:` page from reaching a relay on the local network.

**Mistake:** pong worked with our own relay and failed on the public one, which hangs up on any message not shaped like PeerJS's own. Our relay was too forgiving. It now refuses the same messages, and the tests cover it.

## 6. The builder

One static page. `build.mjs` places the libraries and every app inside it, so it also works from a double-click with no network. Previews run in a sandboxed frame with its own origin, close to how a real `data:` page behaves.

## 7. The biometric lock and the new layout

- **Problem:** a `data:` page cannot use passkeys. **Answer:** outbound auth. The URL carries the encrypted app to an https page, and that page does the check.
- A prompt that only hides the app would be decoration, since anyone could read the source. So the passkey's PRF output is what decrypts the app: no check, no key.
- One random key encrypts the app, and each way in (passkey, phrase) wraps that key. Disk encryption works the same way.
- The unlocked app runs in a frame with an empty origin, so it cannot reach the unlock page or its passkeys.
- The builder became one screen: library, code, preview, and one bar with the size and the actions. Less common jobs moved into dialogs. Unsaved edits are now kept when you switch apps.

**Mistake:** two inlined libraries used the same helper names, and the page died on load. `build.mjs` joins files into one scope, so top-level names must be unique.

**Test trap:** Chromium's simulated fingerprint reader stays locked after a failed check. Test the failure last.

## 8. The installed app

- One manifest, four icons and one offline worker. No framework.
- The worker's version is a hash of every file it keeps, so any change makes a new version and nobody has to remember to bump a number.
- Updates wait for a press. A page that reloads itself could interrupt someone's work.
- Every app has a **Full page** button beside **Run**. On a hosted copy, and in the Android app, untouched built-in apps open on their own https address, where the camera and sensors work. Edited, saved and invented apps fill the screen inside their sandbox, so code from elsewhere never reaches the builder's storage. There, the camera needs a hosted copy.

## 9. The PIN lock

- **Problem:** WebCrypto is switched off on a `data:` page. **Answer:** the locked URL carries a small JavaScript scrypt, ChaCha20 and HMAC.
- scrypt is slow and needs 128 MB for each guess. That is a second or so for the owner, and a real cost for someone trying millions.
- The encrypted bytes sit after the compressed page as plain binary, so they are encoded to base64 once.
- Every algorithm was compared with Node's own before it went near a page.
- The lock page keeps its names inside a block. `document.write` keeps old top-level names alive, and they would clash with the app's.

## 10. Wren is typing

- A short contract file came first: what each module must export, the three beasts, and the safety rules. Then five agents built camera effects, sound, sensors, puzzles and dialogue at the same time while the director was written against the contract.
- The person you save and the person you chat with are the same. That one idea links the small talk, the whispers and the endings.
- A normal chat has to feel good first, so the writing got the most care. Fear comes from her not noticing.
- Puzzles use whatever the device allows. Six need no permission at all, so the game works with everything refused.
- If a puzzle breaks, it counts as a win.

**Mistake:** a message typed while Wren was mid-sentence waited in line, which was wrong for someone typing about real distress. That check now runs the moment a message is sent.

**Mistake:** a perfect run filled in the beast's whole name, so the final ritual solved itself. Only a test that expected a loss there caught it.

**Mistake:** a line comment at the end of a one-line block swallowed the code after it. The page did not start.

**Mistake:** module scripts never ran from a `data:` URL, because the loader did not close the page it wrote. The packer now closes it for any app that waits for the page to finish.

## 11. Loose balloons

- WebXR alone would have left out every iPhone, so the same toys run in three views: camera picture, turning phone, and walk-around AR. Only the camera matrix changes.
- The balloons look real because they reflect the live camera picture and take their brightness and tint from it. A window-shaped highlight, deeper colour at the edges and a soft shadow on the floor do the rest.
- Strings are 17 linked points. A held string pulls the balloon, so Tumble can be carried off with no special animation.
- Waving works by comparing two 32 by 24 pictures. If most of the picture changes, the phone moved and it is ignored.
- It has its own small WebGL renderer, so it needs no 3D library.

**Mistake:** bubbles came out striped, because a scaled normal was used without being shortened to length one.

**Test trap:** strokes and throws looked broken on a slow test machine. Events fired at real finger speed showed they were fine.

## 12. First fixes from real phones

**Mistake:** nobody could tap the message box in Wren. The empty puzzle layer lay over the chat and took every tap. The tests had filled the box by script, which goes around layers. They now click and tap like a person.

**Mistake:** the balloon game hid why AR failed. Browsers can report AR as supported when the phone's AR service is missing. The game now names the reason, says what to do, retries with fewer features and offers the camera view.

## 13. An idea becomes an app
The request: use the phone's Gemini Nano to turn a typed idea into a mini app.

- **Reach.** Nano lives in Android's AICore service. Native apps reach it through ML Kit. Chrome offers it to web pages on computers only. So `lib/minds.js` looks for the Android bridge, then Claude (in the Claude copy), then Chrome's `LanguageModel`, and otherwise offers copy and paste.
- **Size.** Question and answer share about 4,000 tokens. Free-form HTML from so small a model breaks often, so it fills in recipes. The first question picks a kind (about 230 tokens), the second carries that kind's instructions and one example (170 to 290 tokens).
- **Trust.** Answers are data. Everything is measured against the kind's shape, text is set as text, and formulas go through a small parser, never `eval`. A cut-off answer has its brackets closed. One retry tells the model what was wrong.
- **Android.** Tool versions and calls follow Google's own sample and its ML Kit skill for coding agents.

Tested: all 12 kinds in Chromium, and the full flow with a stand-in model through both the browser and the phone bridge, including bad answers, cut-off answers, stop, change, reset and saving. Not tested: a real Gemini Nano, and the Android app, which could not be compiled where this was written. GitHub Actions compiles it.

## 14. Teaching games for the new browser AI
The request: apps that use and explain the APIs behind Chrome's Early Preview Program. That page covers built-in AI and WebMCP, which are different ideas, so there are two games.

- **Play first, explain after.** Each game makes the one idea worth remembering happen: a ranked guess, a one-way language pair, a setting instead of a prompt, invented detail, start and end positions, the shape of an answer.
- **Honest stand-ins.** Most browsers lack most of these. Sniff has a real, tiny detector (word lists and letter groups). Squash copies whole sentences. The translation chains and outfits were written by hand and say so.
- **WebMCP as cause and effect.** The butler fails for the same reasons real agents do. The tools are registered with `document.modelContext` when it exists, so a real agent moves the same room.

Tested: both games played to the end in Chromium at phone size, every wrong answer in the butler, and tool registration against a stand-in `document.modelContext`. Not tested: the real models, and a real agent.

## 15. Brain workshop and the switch panel
- **The doodle network.** 28 by 28 pixels, three convolutions (8, 16 and 24 filters), one table: 9,091 numbers, stored as whole bytes in about 12 KB of text. `tools/doodles/gen.py` drew 90,000 wobbly doodles of ten shapes and a "scribble" class, and a small C program trained on 85,000 of them. It read 98.8% of the 5,000 it had not seen. Those are drawn by a program too, so people will do worse. The scribble class came second: without it, one straight line scored 97% as a cross. Adding it also broke training for a while, because the target scores no longer added up to 1.
- **A lesson that was false.** The first swirl puzzle claimed to need two layers, but one was enough. It was tightened until one layer of 8 failed all 8 tries and two layers of 8 passed.
- **The race is measured.** On the build machine (2 cores, no graphics chip) WebNN was about 50 times faster on two 640 by 640 tables and over 1,000 times slower on two 2 by 2 tables.
- **Switches.** Names come from Chrome's docs and the WebNN project. The panel checks whether each feature is really there instead of trusting a version number.

Tested with the real WebNN in Chromium 159 on its processor, including the camera loop with a test camera, and again in plain JavaScript. Not tested on graphics chips, AI chips or phones.

## 16. A better way to use a small model: hardly at all
The request: a better way for a small model to build mini apps, perhaps with Transformers.js.

Real models were run in a plain web page, on two processor cores.

- **Qwen2.5 0.5B, answering in JSON.** It copied the example's question, translated "chickens" as "sheep", and once filled a packing list with Java code.
- **Qwen3 0.6B, plain lines.** Decent lists in English and Spanish, about 10 seconds each. But "apple" in Spanish became "aplicable", and Triceratops became marine life. Asked for a form, it copied the form.

So the model moved to the end of the line. Most ideas already contain the app, facts come from places that have them, and a small model is only asked to "list some things" or "say one thing". The code owns the structure: a story always has one start, two turns and four endings.

- **Quizzes without a model.** Wikipedia's first sentences become riddles with the answer hidden. Wrong answers are the other articles' titles, so they are always believable.
- **Search by relevance, not popularity.** The popular ranking mixed in celebrities and unsuitable pages. A word filter and a rule against films and comics do the rest.
- **One worker, ended when needed.** A failed load broke every later load on the same page, and a second load ran out of memory.

Tested: every step in Chromium with stand-in answers, the models above for real on a processor, and the Wikipedia step for real on volcanoes, dinosaurs and Rome. Not tested: the in-page writer on a graphics chip or a phone, and LFM3.

## 17. Point, cut out, define
The request started from a link to Phi-3 Mini in ONNX, which is a chat model. The part worth taking was the idea behind it: Transformers.js running small ONNX models in the page.

Candidates were run for real in a plain web page on two processor cores, before any design.

| Model | Job | Time each | Verdict |
|---|---|---|---|
| D-FINE nano at 640 px | find | about 340 ms | kept. At 320 px it lost the cat |
| SlimSAM, point prompts | cut out | 8.3 s, then 260 ms | dropped. Slow, and it cut out the blanket |
| U²-Netp on each found box | cut out | about 1.5 s | kept. Clean outlines from 4.6 MB |
| MobileNetV4 small | finer name | about 30 to 60 ms | kept. MobileNetV2 called a remote control a harmonica |

- **Three small models beat one big one.** The finder says where, the scissors only ever see one object, and the namer adds "corgi" to "dog".
- **Names are fenced in.** A finer name must belong to the same family, so a table never becomes a plate. People are never given a finer name. "Tandem" was removed after ordinary bicycles kept getting it.
- **Things with no word.** If the finder sees nothing, whatever stands in the middle is cut out anyway and the namer has a try. The tiger in the test photo was missed by the finder and named this way.
- **Two workers.** Finding and cutting run side by side, so a slow cut never freezes the labels. Between cuts, the outline rides on the moving box.
- **Failures are contained.** One wrong input size broke every later run on the page. Any failure now replaces the whole worker, and moves from the graphics chip to the processor.
- **Snip uses its own frame.** The sticker is cut from the exact frame you pressed on, however slow the device is.
- **Definitions, not chat.** WordNet has a line for every name, needs no model and cannot make things up. Odd entries were rewritten. Its Spanish was patchy, and some of it was wrong, so only the 80 handwritten names have Spanish.

Tested: the models and the app's engine code for real on a processor with six photos. The whole app in Chromium with a simulated camera and stand-in models that read the pixels: tracking, mirroring, photos, album, a refused camera, a blocked download, and a graphics chip that fails. Not tested: real phones, real graphics chips, or the whole app and the real models together.

## 18. It started strong and slowly lagged
The first What's that? ran as fast as it could, for ever. Measured with stand-in models that answer at once:

| Each second | Before | After, moving | After, still |
|---|---|---|---|
| Model runs | 58 | 7 | 0.6 |
| New canvases | 116 | 0 | 0 |
| Canvas memory set up again | 237 times | 0 | 0 |

- **Rest is part of the loop.** `Pace` rests at least 0.6 times as long as each run took, and 2.2 times when runs get much slower than their best. A phone that is never allowed to cool slows itself down.
- **Look at what changed.** A 24 by 18 thumbnail shows whether the picture moved. If not, nothing is found, cut or named again.
- **Reuse everything.** One canvas and one block of numbers per job.
- **One load, ever.** Pressing start six times used to load five workers. `Helper.start` now joins the load already running.
- **The screen belongs to the camera.** One Menu button, two lines of words, and the rest behind More.

The scavenger hunt came from the same request. It needs the finder only while someone is hunting, and nothing between finds, so it is the coolest of the two. The finder is asked about one thing, which lets a weaker match count if it holds for about a second.

## 19. Scratching a video
Moving a `<video>` back and forth cannot work: it seeks in jumps, and has no sound in reverse. So the clip is taken apart first. The sound becomes plain samples and every frame a small JPEG.

- **The needle is the clock.** An AudioWorklet moves a position over the samples, one sample at a time. The picture is drawn from wherever the needle says it is, so the two cannot drift.
- **Hands are jerky, sound is not.** A finger is reported 60 to 120 times a second. Each step is spread over the time it took, and what is left joins the next step, so the steps are not heard. A needle that stands still is silent.
- **Fast is averaged.** Above normal speed, neighbouring samples are averaged. Skipping them makes harsh false notes.
- **Frames are unpacked near the needle only**, ahead in the direction of travel. All 15 seconds at once would need over 900 MB.

Measured with a tone: the pitch matched the hand's speed within half a percent from 0.4 to 2.5 times normal, both ways, 4 to 8 ms behind the finger. Measured in the saved file, with a video whose brightness and pitch both tell the time: the waves heard and the distance the picture travelled agreed within 2%.

Two faults showed up only in the measurements. The browser's compressor raises the volume by itself and was clipping the recording. A captured canvas also arrives later than its sound, so the recorded sound is held back 70 ms.

Not tested: real phones, Safari, and sharing to a real app.

## 20. A library of every string
The idea: count through base64 strings for ever and keep the ones that are images.

- **The honest problem.** The first 8 bytes of a PNG alone are 1 in 18 quintillion. Counting would show nothing in a lifetime.
- **The way round it.** Fix the part that every small bitmap shares and count through the rest. 54 header bytes make exactly 72 letters, with none left over. From there on, every string is an image.
- **The new problem.** Almost all of those are static. So order is scored, and only orderly ones are shown. With 64 squares, mirror images are rare enough to be exciting and common enough to be found.
- **No invented odds.** 137 billion random pictures were scored in C. The app's own readers were then checked against that table: 1 in 164,816 predicted and 1 in 156,250 seen at one score, 1 in 25,763 and 1 in 25,829 at another.
- **Not repeating.** Each reader walks a shuffled order that can be inverted. 200,000 addresses were turned into pictures and back without an error.
- **WebNN earns its place.** Likeness needs a network, and there are tens of thousands of candidates a second. Which creatures turn up by themselves and which need the wanted poster was set from counts over 4 billion strings, not by feel.
- **Heat.** Phones start on one reader that rests half the time, and stop when the page is hidden.

Speed: about 65 million strings a second for one half-resting reader on the test computer. Tested in Chromium, with WebNN on and off, with workers and without. Not tested: real phones, Safari, and WebNN on a real graphics chip or NPU.

## 21. A room in a string
The idea: camera frames as base64 images, broadcast to everybody on a locked `data:` channel, from nobody to thousands.

**Two walls, and the ways round.** A `data:` page is not a secure page, so it never gets a camera. The string therefore watches, and points to the link for going on. And no device can receive a thousand cameras, so the room decides who is sent whole and who is part of a picture.

**The brain came first.** `lib/room.js` knows nothing about cameras or networks, so thousands of copies can run on a pretend network with a pretend clock. That found what no test with two phones would have:

- Somebody passing a speaker's pictures up marked them as seen, then dropped them when they came back down. Everyone below lost that speaker.
- People who can only watch took the places near the top and blocked them.
- After the keeper left, whole branches hung themselves from the bottom, and the tree grew twice as deep.
- With too few places offered at the door, 3% of 5,000 people never got in.

| 5,000 pretend people, all arriving within a minute | |
|---|---|
| Got in | 5,001 of 5,001 |
| Steps from the keeper, at most | 9 |
| Links on any one device, at most | 5 |
| Received the video on stage | 100% for the middle person and for the unluckiest hundredth |
| Busiest device | 85 pictures a second |
| After the keeper vanished | a new one within 1 second, and one tree again within a minute |
| After 30% vanished at once | 3,467 of 3,475 back within 40 seconds |

**Then real wires.** Four browser sessions on one computer, with fake cameras, real WebRTC, a local copy of the meeting point and the real A-Frame: video and voice both ways, wrong PIN refused, the locked string opened as a `data:` page and showed the room, the owner removed someone, and the room healed 1.3 seconds after the keeper left.

Not tested: real phones, real homes and routers, the public meeting point, a headset, and any real crowd. The numbers for thousands are from the simulation.

## 22. What was hammering the graphics chip
A phone or laptop ran hot soon after opening one of the new apps. Every app was opened in turn with counters on its drawing, WebGL and WebNN calls.

| App | Before | After |
|---|---|---|
| The Endless Library | 26 WebNN jobs a second from the first moment, without end | 4 a second, only full batches, asking for the low-power chip |
| Scratch that | redrew the opening record at full screen speed for ever, 133 million pixels a second; 24,180 drawing calls a second on the deck | 45 million, stopping after 9 seconds; 240 calls a second |
| Locked Channel | drew the 3D room as fast as the screen allows | 30 pictures a second, adjustable |

The counts come from a test browser without a real graphics chip, so they show the work asked for, not the heat. The Library is the only app that used WebNN at startup. Its jobs were tiny and constant, which is the worst pattern: the chip never gets to sleep. On this processor, plain full speed was no faster than the saving mode, so **Race the chips** lets each device answer for itself.

## 23. Super G
- **Sounds without samples.** `lib/noise.js` builds each one: a flapping valve with uneven timing for the farts, a pulse through three throat resonances for fahh and bruh, five detuned saws with a falling start for the air horn.
- **A meter found what ears had to guess.** The first farts carried a large constant offset, which eats loudness and clicks. The resonators were far too strong at low notes. Both showed in the numbers.
- **Length and pitch are separate.** The wave is cut into 42 ms pieces that overlap, and each is slid up to 9 ms to line up with the one before. Checked with a tone: pitch within 0.3%, length exact.
- **The beat is booked ahead** on the sound clock by 140 ms. With the page frozen on purpose for 90 ms, every hit still landed within 0.1 ms of its place.
- **Pictures as functions of time.** The cartoons can be drawn for any moment, so reversing, stretching and scratching cost nothing extra.
- **Quiet when idle.** No drawing at all when nothing plays.

**The studio came next.** The board now draws on its own hidden square. A last step puts that square and the camera together on the screen, and the screen is what gets recorded, so you see exactly what you will get.

- **A recording keeps its shape.** Changing the size of a canvas in the middle of a recording can break the file, so a new layout is fitted inside the shape the recording began with.
- **The voice never reaches the speaker**, or it would howl. It joins the board's sound only on the way to the recording, and a soft curve rounds off the moments when both are loud.
- **One camera, one user.** Recording a new button borrows the camera from the studio and gives it back.

Tested with a simulated camera and microphone: voice alone was in the file, muted was fully silent, the film followed a scratch while the camera kept moving, and turning the studio off released the camera and stopped all drawing.

Nobody has listened to these sounds yet: they were checked by measurement and by pictures of their spectrum. Not tested: real phones, Safari, real microphones and sharing to a real app.

## 24. Cantrip: talking with nothing in between
The question: with only a phone and a browser, what can two people still say to each other when every service is gone? MDN's list of about 150 Web APIs was read with that question in mind.

- **The carriers came first**, as plain functions that can be tested without a browser. The song was sent through simulated rooms before any button existed.

| The song, 41 letters | Understood |
|---|---|
| Clean, or recorded at a different sample rate | 60 of 60 |
| Noise 9 dB louder than the song | 20 of 20 |
| Noise 12 dB louder | 0 of 20 |
| A room that rings for 0.4 s, echo as loud as the song | 6 of 6 |
| A room that rings for 0.8 s, echo 3 dB louder | 3 of 6 |
| A minute of pure noise | no false messages |

- **A room keeps ringing.** Taking away a third of the note before is what made echo bearable.
- **Light is read by the shape of its noise.** The first reader turned the camera's own flicker into letters. Now a change counts only when it is far larger than the usual jump between two pictures.
- **A handshake that fits in a mouth.** A WebRTC introduction is over 500 letters. Only the name, the secret, the fingerprint and the local address matter, and those pack into about 100. The rest is rebuilt on the other side.
- **Voice comes later.** The first handshake opens only a text channel. Voice is agreed over that channel, so nothing more has to be carried by hand.
- **A chain must not echo.** Every message is remembered for a minute, and never repeated twice.
- **One source for app and spell.** The weaver prints the very functions the app is running, and takes only those a spell mentions. A spell that shows and lists what you type is 3.5 kB, and its link fits one QR code.
- **Morse has no small letters**, so a locked message dies in it. The app says so when somebody mixes the two.

Tested in Chromium: the story to its end, a phone hearing its own song, a spell that heard a recorded song and repeated it once, a camera reading Morse, two browsers joined with text and voice both ways, spells run from a file and from a `data:` link.

Not tested: two real phones, real rooms and distances, the torch, NFC tags, a real radio, iPhones, and a hotspot with no internet. **Try it with your own phones before you rely on it.**

## 25. Squawk: getting someone in quickly
- **Nobody has to answer.** A normal WebRTC meeting is offer, answer, back again: two scans in a fixed order. Here both sides call themselves the caller. Each shows one code and reads the other's once, in any order. The browsers settle who leads, and which code sorts first settles who starts the encryption. That made Face to face possible: both phones show and look at the same moment.
- **iPhones cannot read codes in a web page**, so `lib/qrread.js` does it: about 20 ms for a picture. It read every test picture that was turned, soft, noisy, dim or mirrored, and began to fail only on dense codes at a steep angle.
- **A guest app in one code.** `lib/pocket.js` is a complete text client of about 3,100 letters. As a `data:` link it is about 2,900, just inside the 2,953 limit of a QR code. A page opened that way may not use the microphone, but it may make sound, so it sings its code and the host listens. A code that dense is hard to scan, so it can also be shared as text.
- **Voice is data, not a call.** 16,000 samples a second, one byte each. It plays at once, needs no second handshake, sounds the same in every browser, and is already a recording when the button is let go. Whisper reads the same samples.
- **The flipbook never waits for a lost page.** After the first round, pages are mixtures of several pages, so any new one helps.
- **The Wi-Fi room** needs no list of networks: the outside address is hashed into a name, and the first to arrive takes that name and passes messages on. When they leave, somebody else takes it. Phones on a mobile network can share an address with strangers far away, so a person who was not reached over the local network is marked "Maybe not in this room".
- **Some Wi-Fi keeps its guests apart.** Then nothing local works, and the app says so and suggests a hotspot.
- **Newer Chrome asks before a page may reach the local network.** The app tells people to allow it.

Tested in Chromium with a pretend meeting point: a link joined 1.9 seconds after opening, face to face in 0.3 seconds once both saw a code, by sound in 41 seconds, four people introduced to each other, live voice, a video message, the guest app from its `data:` link, a voice by flipbook in 2.7 seconds, and the Wi-Fi game to the end, also when the host left.

Not tested: real phones, the real meeting point, real rooms, the sonar, NFC, AirDrop and Quick Share, and Whisper itself (a stand-in was used, because this workspace cannot reach the model).

## What was tested

- `npm test`: compression against Node's own zlib, every app packed and unpacked, QR limits, the relay
- QR codes of 19 different sizes, read back with OpenCV
- In desktop Chromium 159: every packed app opened, both pong versions played live between two separate browsers, including leaving and rejoining

The installed app was tested in Chromium on localhost: no install errors, every page opened with the server switched off, and an update arrived and was applied by hand.

Loose balloons was tested in Chromium with a simulated camera, microphone and motion sensor. Walk-around AR ran against a stand-in session, not a real one.

Wren was played automatically in Chromium to all three endings, with a simulated camera and microphone and with both refused.

The PIN lock was tested in Chromium from real `data:` URLs: right PIN, wrong PIN, a cut-short URL, and live pong through a locked URL.

The fingerprint lock was tested in Chromium on localhost with a simulated fingerprint reader: right finger, wrong finger, another device, a device without PRF, right phrase, wrong phrase, and reuse of one passkey.

For the live test, players met through `tools/relay.mjs` on one computer, with Chrome's local network check switched off.

## Not tested yet

- Loose balloons on a real phone, in real AR, and with real children
- Wren on a real phone, with a real face, voice, vibration and motion sensors
- Pong between two real devices on different networks
- Real phones and phone cameras, Safari and Firefox
- Installing on a real phone, or from a hosted https page
- The PIN lock on phones, in Safari and in Firefox
- The lock with a real fingerprint reader, and on a hosted https page
- The test bench on https with real sensors

## Recipe for the next app

1. Start from `apps/blank.html`. Keep everything in one file.
2. Get it working, and only then make it small.
3. Watch the size bar in the builder. For a QR code, stay under 2,953 characters including any `#room`.
4. Use short element ids as globals, and wrap scripts in `{ }` so names don't collide.
5. Don't rely on localStorage, the clipboard, the camera or sensors in a `data:` page.
6. Paste the finished URL into a real address bar. A preview is not proof.
