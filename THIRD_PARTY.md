# Third-party work

## neobrutalism.dev star shapes

Used in `apps/starscii.html` (all 40) and `apps/starscii-mini.html` (6, with coordinates rounded).
Source: https://github.com/ekmas/neobrutalism-components

```
MIT License

Copyright (c) 2023 Samuel Breznjak

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## WordNet 3.0 definitions

Used in `apps/looker.html`, shortened, with some rewritten. Copyright 2006 by Princeton University. The full licence is in `tools/names/WORDNET-LICENSE`. `tools/names/labels.json` is the ImageNet class list from https://github.com/raghakot/keras-vis (MIT).

## A-Frame 1.8.0

Loaded by `apps/channel.html` from aframe.io, or jsDelivr when that fails. MIT, © A-Frame authors. Not copied into this repo.

## Services the apps can contact

These are not bundled. The apps reach them from the player's browser.

- **PeerJS public server** (`0.peerjs.com`): both pong versions, only so two players can find each other.
- **Google public STUN server** (`stun.l.google.com`): both pong versions, so each browser learns its public address.
- **PeerJS public TURN servers** (`eu-0` and `us-0.turn.peerjs.com`): both pong versions, only when a direct connection fails. The game data then passes through them, encrypted.
- **Google Fonts**: full Starscii, Wren is typing and Loose balloons.
- **jsDelivr and Hugging Face**: What's that? downloads its library and three models after you press start. The builder's optional writer does the same.
- **Wikipedia**: What's that? when you press Look it up, and quizzes the builder makes from a topic.
- **picsum.photos**: full Starscii, only when someone presses Random photo.
