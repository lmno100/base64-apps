# Standards in the stack

## Every app

| Job | Standard |
|---|---|
| `data:` URL scheme | RFC 2397 |
| URL syntax, and the `#room` fragment | RFC 3986 |
| Base64 | RFC 4648 |
| DEFLATE, raw | RFC 1951 |
| `text/html` media type | RFC 2854 |
| MIME types | RFC 2045, RFC 2046 |
| UTF-8 | RFC 3629 |
| Origins, and why a `data:` page is locked down | RFC 6454 |
| QR codes | ISO/IEC 18004 |
| HTML, Fetch, URL, Compression Streams | WHATWG living standards |

## Loose balloons

| Job | Standard |
|---|---|
| Walk-around AR | W3C WebXR Device API, WebXR Augmented Reality Module |
| Turning and shaking the phone | W3C Device Orientation and Motion |
| Camera and microphone | W3C Media Capture and Streams |
| 3D drawing | Khronos WebGL 2 |

## Installed app

| Job | Standard |
|---|---|
| Install details, name and icons | W3C Web Application Manifest |
| Offline copies and updates | W3C Service Workers |
| Icons, PNG | RFC 2083 |

## PIN lock

| Job | Standard |
|---|---|
| Slow, memory-hard key from the PIN, scrypt | RFC 7914 |
| PBKDF2, used inside scrypt | RFC 8018 |
| Encryption, ChaCha20 | RFC 8439 |
| Tamper check, HMAC with SHA-256 | RFC 2104, RFC 6234 |

## Biometric lock

| Job | Standard |
|---|---|
| Passkeys and the PRF extension | W3C Web Authentication, Level 3 |
| Talking to the authenticator | FIDO CTAP 2 |
| Encryption, AES-256-GCM | RFC 5116 |
| Key from the passkey, HKDF | RFC 5869 |
| Key from the phrase, PBKDF2 | RFC 8018 |
| HMAC, SHA-256 | RFC 2104, RFC 6234 |
| Passkey data formats, CBOR and COSE | RFC 8949, RFC 9052, RFC 9053 |
| base64url | RFC 4648 |

## Live pong

| Job | Standard |
|---|---|
| WebSocket to the relay | RFC 6455 |
| TLS under `wss:` | RFC 8446 |
| JSON messages | RFC 8259 |
| WebRTC overview | RFC 8825 |
| Session setup (JSEP) | RFC 9429 |
| Session descriptions (SDP) | RFC 8866 |
| Finding a path (ICE, STUN) | RFC 8445, RFC 8489 |
| Fallback path (TURN) | RFC 8656 |
| Encryption (DTLS 1.3 or 1.2) | RFC 9147, RFC 6347 |
| Transport (SCTP, and SCTP over DTLS) | RFC 9260, RFC 8261 |
| Data channels, and opening them | RFC 8831, RFC 8832 |
| Hidden local addresses (mDNS) | RFC 6762 |

## Starscii exports

| Job | Standard |
|---|---|
| PNG, and zlib inside it | RFC 2083, RFC 1950 |
| Opus audio | RFC 6716 |
| WebM container (Matroska, EBML) | RFC 9559, RFC 8794 |
| GIF89a | CompuServe specification |

The browser implements most of these. This repo contains its own code for DEFLATE compression (`lib/pack.js`), QR codes (`lib/qr.js`), GIF encoding (`apps/starscii.html`) and the server side of WebSocket (`tools/relay.mjs`).
