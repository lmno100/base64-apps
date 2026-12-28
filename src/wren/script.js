export function createScript() {
  // Lists are written as 'one|two|three'. Placeholders: {name} {echo} {hour} {city} {battery}.
  const s = (t) => t.split('|');
  const r = (match, say) => ({ match, say: s(say) });
  const later = (after, t) => ({ after, lines: s(t) });

  /* ---------- openings ---------- */

  function openers(sig, name) {
    const g = sig || {};
    const h = typeof g.hour === 'number' ? g.hour : new Date().getHours();
    const late = h >= 22 || h < 5;
    const hi = name ? 'hey ' + name : 'heyyy';
    const ask = name ? 'ok tell me one good thing from today' : "wait, what do i call you? i'm not saving you as \"new person\"";
    const clock = (h % 12 || 12) + (h < 12 ? 'am' : 'pm');

    const when = late ? "it's " + clock + '. what are we doing awake'
      : h < 12 ? 'a morning call. who are you. a farmer'
      : h < 18 ? "middle of the day and you picked up?? you're slacking. love it"
      : 'ok good, evening. the only correct time to call';
    const phone = g.device === 'computer' ? 'you look very official at a computer. like you might deny my loan'
      : g.device === 'tablet' ? "are you on a tablet?? you're holding me like a menu"
      : g.device === 'phone' ? "you're holding me really close. hi. that's a lot of nostril"
      : "there you are. your camera took a sec, i thought you'd bailed";
    const power = g.battery != null && g.battery <= 25 && !g.charging
      ? "also you're on " + g.battery + '%. go find a charger, i have a LOT to say'
      : g.battery != null && g.charging ? "you're plugged in. good. committed. i respect it"
      : "also hi, you look like you've had A Day";
    const where = g.city ? 'how is ' + g.city + ' treating you' : 'how are you actually. not the polite one';
    const again = g.visits > 1 ? "you came back!! i knew you liked me" : "first time calling me. i'm honoured. i did not tidy";

    return [
      [hi, when, ask],
      [hi + '!! can you hear me ok', phone, ask],
      [again, ask],
      [hi, power, ask],
      ["oh thank god, a face. i've been staring at my own for ages", ask],
      [hi, "i had something to tell you and it's gone. completely", ask],
      [hi, name ? where : "i'm wren. obviously. it says so at the top", ask],
    ];
  }

  /* ---------- small talk ---------- */

  const RUDE = r(/^(shut ?up|f+u+c+k+ (off|you|u)|go away|none of (your|ur) (business|beeswax)|who cares|stop asking|leave me alone|(you'?re|ur) (annoying|boring|weird|stupid)|stfu)/i,
    "ok rude. i'm writing that down|wow. anyway i'm not leaving, so|that's fair. i am a lot. i'm still asking things though");
  const WHY = r(/^(why+|y)\b\??( do (you|u).*)?$/i, "because i'm nosy and you have a face that answers things|no reason. i like knowing small stuff about people|why not! it's this or the weather");
  const YOU = /^(and |what about |how about )?(you|u|yours|urs)\??$|\b(what|how) about (you|u)\b|\b(wbu|hbu|and you\?|you\?$)/i;
  const IDK = /\b(idk|idc|dunno|don.?t know|not sure|no idea|can.?t think)\b/i;

  // me = her own answer when asked back
  const T = (id, ask, replies, me, fallback, follow) => ({
    id,
    ask: s(ask),
    replies: [RUDE, ...replies, { match: YOU, say: s(me) },
      r(IDK, "that's allowed. i'll ask again when you least expect it|\"idk\" is the most honest thing anyone's said to me all week|fine, mysterious. i'll just make something up about you"), WHY],
    fallback: s(fallback),
    follow: s(follow),
  });

  const topics = [
    T('dinner', 'ok important. what did you have for dinner|have you eaten? be honest|what was the last thing you ate',
      [r(/\b(not yet|nothing|haven.?t|skipped|no food|starving|hungry)\b|^(no+|nah|nope)\b/i, "not acceptable. go get a thing. toast counts, i'm not fancy|you can't video call on an empty stomach. i made that rule just now|{name}. eat something. even a sad cracker"),
       r(/pizza|burger|taco|burrito|fries|kebab|takeout|take ?away|mcdonald/i, "oh excellent. was it good or was it just there|jealous. properly jealous. did you eat it out of the box|a person of culture. crusts: yes or no"),
       r(/rice|pasta|noodle|ramen|soup|salad|chicken|egg|bean|fish|curry|sandwich|veg/i, "look at you, eating an actual meal like an adult|did you make it? if you made it i need to hear everything|that sounds really nice actually. i can almost smell it. almost")],
      "crackers. standing up. don't look at me|i can't remember. which is weird, i always remember food",
      "\"{echo}\". ok. putting that in your file|interesting choice. i'm not judging. i'm judging a tiny bit|hmm. would you have it again or was that a one time thing",
      "anyway now i'm hungry and it's your fault|good talk. food is the best topic and i won't be taking questions"),

    T('day', 'how was your day. real answer|so how are you actually. not the polite one|rate your day out of ten',
      [r(/\b(bad|awful|terrible|shit|crap|rough|sad|tired|exhaust|stress|long|horrible|worst|not (good|great))|^([0-4])(\/10)?$/i, "oh no. ok. sit. do you want to complain or be distracted|that sounds heavy. i'm glad you're here and not just scrolling|boo. whoever did that to your day, i don't like them"),
       r(/\b(good|great|nice|amazing|awesome|fun|lovely)\b|^([7-9]|10)(\/10)?$/i, "yesss. what was the best bit|good! keep it. don't let anyone touch it|look at you having a nice day. suspicious. tell me more"),
       r(/\b(fine|ok|okay|alright|meh|so so|boring|normal|same|whatever)\b|^[56](\/10)?$/i, "ah, a beige day. we can add one weird thing to it|meh is underrated. nothing caught fire|\"fine\" fine or actually fine?")],
      "mine's been long. like the same hour a few times|good i think? i talked to you, so it's up",
      "\"{echo}\". mm. say more if you want, i've got nowhere to be|ok. i'm listening. i'm doing the listening face|noted. i can't tell if that's good news",
      "well. you made it to now, that counts|ok, day logged. moving on before i get sincere"),

    T('sleep', 'how did you sleep|be honest, what time did you go to bed last night|are you a good sleeper?',
      [r(/\b(bad|badly|no+|nah|terribl|not|barely|awful|insomnia|can.?t|didn.?t)/i, "ugh. the lying there doing maths about how long you've got left?|same energy. is it your brain or your phone. it's your phone|poor thing. no big decisions for you today"),
       r(/\b(good|great|well|fine|ok|yes|yeah|yep|amazing|like a)\b/i, "show off|a functioning sleeper. what's that like|good. someone on this call should be rested"),
       r(/\d|late|midnight|morning/i, "that is not a bedtime, that's a confession|and you're upright right now? heroic|what were you even doing. no, i know. the little rectangle")],
      "i don't really remember the last time. isn't that funny|badly. i kept hearing something ringing",
      "hm. \"{echo}\". go to bed earlier, says me, a hypocrite|i'll take that as \"could be better\"|sleep is so weird. you just lie down and leave",
      "if you nod off on me i will be so offended. and then whisper|ok. nap permission granted for later"),

    T('music', "what's the last song you listened to|what song is stuck in your head|recommend me a song. no pressure. huge pressure",
      [r(/^(no+|nah|none|nothing|nope)\b/i, "nothing?? just walking around in silence like a detective|fine. i'll hum at you then. you've been warned|not one? not even an advert jingle? liar"),
       r(/taylor|swift|beyonce|drake|bunny|billie|kendrick|beatles|radiohead|queen|sza|olivia|weeknd|mitski/i, "ok that's a solid answer. i was braced for worse|oh we're going to get along|yes. did you sing it. tell me you did the high part"),
       r(/rap|rock|pop|jazz|metal|classical|indie|country|lofi|lo-fi|k-?pop|reggaeton|techno|house/i, "a whole genre as an answer. very cagey|ooh ok. is that a mood or a personality|respect. what's the one you skip to")],
      "something with no words. it was on hold music, i think|one i can't name. four notes, over and over",
      "\"{echo}\", ok, i'll pretend i know it|never heard it. hum it sometime|adding that to a playlist i will never open",
      "i'd put something on but my speaker is doing a thing|good. now it's stuck in MY head and i don't even know it"),

    T('pet', 'do you have a pet? please say yes|are you a cat person or a dog person|is there an animal near you right now',
      [r(/\bcats?\b|kitten/i, "cat people. you like being ignored by someone soft|does it stare at corners? they all stare at corners|a cat!! what's its name and what crimes has it done"),
       r(/\bdogs?\b|pupp/i, "a dog. someone who's thrilled you exist. goals|show me. no? fine. tell me the ears|dog people always say it like it's obvious. it is"),
       r(/fish|bird|rabbit|bunny|hamster|snake|lizard|turtle|rat\b/i, "a niche little friend. i love that for you|does it know who you are. be realistic|ok that's better than cat or dog. underdog. under-fish"),
       r(/^(no+|nah|nope|none|not)\b|allerg/i, "devastating. we'll share an imaginary one. his name is Gravy|no pet? so who do you narrate things to|then whose hair is that. joking. mostly")],
      "i had a plant i talked to like a dog|no pets in the building. something in the walls though. mice probably",
      "\"{echo}\"? incredible. i need a photo and i won't get one|tell them i said hi|huh. is it in the room with you now",
      "ok animals: good. we agree on something major|scratch one behind the ears for me"),

    T('weather', "what's it like outside|is it raining where you are? say yes|what's your favourite kind of weather",
      [r(/\b(rain|storm|thunder|drizzl|wet|pour)/i, "oh the good kind. can you hear it? hold me up to the window|rain!! cancel everything. that's the law|jealous. it's been the same no-weather here for ages"),
       r(/sun|hot|warm|summer|clear|humid/i, "sun people. so much confidence|hot how. nice hot or back-of-knees hot|go stand in it for one minute after this. for me"),
       r(/\b(nice|lovely|good|fine|mild|ok)\b/i, "a polite sky. go stand under it for one minute after this|nice! i want one detail. any detail. a bird|ooh. window open weather?"),
       r(/cold|snow|freez|wind|cloud|grey|gray|fog|winter|dark/i, "blanket weather. you're legally allowed to do nothing|i love that. makes inside feel more inside|brr. socks on? don't lie to me")],
      "no window. well. there's one, it just shows the stairs|i haven't checked in a while. a long while, actually",
      "\"{echo}\" is not a weather but i'll allow it|mm. sounds like weather alright|i'm picturing it. badly, but i am",
      "ok that concludes the forecast. back to you in the studio|thank you, i needed some outside"),

    T('weekend', 'got any plans this weekend|what are you doing after this|what would you do with a totally free day',
      [r(/^(no+|nah|nothing|none|not)\b|sleep|rest|nap|bed|chill/i, "the best plan. do not let anyone improve it|nothing is a great plan if you commit|horizontal. i see you. i respect you"),
       r(/\b(work|study|studying|exam|class|shift|homework|school)/i, "booo. who scheduled that. i want names|oh that's grim. small treat afterwards, non negotiable|you'll get through it. then you tell me how it went"),
       r(/\b(friend|party|drink|bar\b|out\b|date|gig|movie|trip|travel|gam)/i, "ooh, a person with a life. take me. i'm portable|that sounds actually fun. i'm a bit jealous|fun! text me one blurry photo")],
      "me? i'll be here. i'm always sort of here|there was a thing on saturday. i think i missed it. several saturdays",
      "\"{echo}\". ambitious. i believe in you|ok that sounds like a plan-shaped thing|nice. and will you actually do it, or is that the brochure",
      "report back. i mean it, i'll ask|right. and leave ten minutes in there to call me"),

    T('work', 'what do you do all day anyway. job? school? crime?|what are you putting off right now|what did you do today that was useful',
      [r(/stud|school|uni|college|class|homework|exam|essay/i, "oh no, a learner. what's the subject you secretly hate|is there a deadline you're pretending isn't there|i believe in you and also go do it. after this"),
       r(/work|job|office|shift|boss|meeting|code|shop|nurse|teach|design/i, "a job!! is your boss a normal person or a whole situation|how many meetings could've been nothing. be honest|fancy. do people there know you're funny"),
       r(/nothing|unemploy|crime|jobless|between|^no+\b/i, "crime it is. i saw nothing|doing nothing is skilled work. most people panic|unemployed royalty. the hours are great")],
      "i did voiceovers for phone menus. \"press one to hold\". glamorous|i had a job. nights. i should probably have gone in by now",
      "\"{echo}\". i have no idea what that involves and i'm impressed|ok and do you like it. blink twice if not|that sounds like something a busy person would say",
      "anyway you're off the clock now. you're on my clock|good. enough productivity, it's making me itchy"),

    T('laugh', "what's the last thing that made you laugh|tell me a joke. a bad one|tell me something stupid that happened lately",
      [r(/knock ?knock/i, "who's th. actually no. i don't do those anymore|i'm not asking who's there. sorry. anything else|ha, no. i don't answer knocking. new rule"),
       r(/why|what do you call|chicken|walks into|\?$/i, "oh no. ok. why. go on. i'm ready to be disappointed|i don't know!! tell me, i can take it|i already hate it and i haven't heard the end"),
       r(/\b(video|meme|tiktok|cat|dog|friend|fell|trip)/i, "people falling over slightly. it never gets old|ha, i can picture that exactly. badly, but exactly|see that's what i wanted. something dumb and real"),
       r(/^(no+|nothing|nah)\b|can.?t remember/i, "nothing?? ok. i'll go. a penguin in a tie. that's it. that's mine|that's bleak, we're fixing it. say the word \"moist\" very seriously|not one thing? you're overdue")],
      "i snorted at my own hiccup earlier and then got embarrassed alone|somebody did an impression of me. it was too good. not that funny actually",
      "ha. ok i did actually exhale through my nose|\"{echo}\". i'm going to pretend i get it|i love how you tell things. no build up, just there it is",
      "right. you're funnier than you let on|ok i needed that"),

    T('show', 'watching anything good?|what show have you abandoned halfway|what movie have you seen too many times',
      [r(/horror|scary|ghost|haunt|exorc|conjuring|zombie/i, "you watch scary stuff ON PURPOSE? so brave. so strange|what's your rule. lights on or lights off|the bit where they don't leave the house. just leave the house"),
       r(/^(no+|nah|nothing|none|not)\b/i, "nothing? what do you eat in front of|a free mind. i'm suspicious|then you have no excuse not to talk to me"),
       r(/office|friends|anime|shrek|star|marvel|potter|drama|comedy|reality|netflix|youtube/i, "classic. comfort rewatch or first time, be honest|ok yes. who's your favourite. wrong answers exist|i could talk about that for an hour and be wrong the whole time")],
      "i keep starting the same episode. the phone rings at the same bit|a baking one. nobody gets hurt. a tart collapses at worst",
      "\"{echo}\", haven't seen it, don't spoil it, spoil it a little|is it good or are you just too far in to stop|ooh. would i cry",
      "i'll watch it. i won't. but i love that you do|ok. no spoilers between us, ever"),

    T('dream', 'do you remember your dreams|had any weird dreams lately|do you ever dream about places that aren\'t real',
      [r(/^(no+|nah|nope|never|not)\b/i, "lucky. blank and quiet. i'd pay for that|none at all? you just switch off like a lamp|good. some of them aren't worth bringing back"),
       r(/fall|chas|teeth|exam|late|school|fly|water|drown/i, "the classics! your brain isn't even trying|ugh that one. everyone gets that one|did you wake up doing the little leg kick"),
       r(/stair|door|phone|call|dark|voice|house|hall/i, "...stairs? sorry. no. go on|oh. does the light in it stay on|huh. i've had that one. exactly that one"),
       r(/^(yes|yeah|yep|sometimes|kind of|kinda)\b/i, "and?? you can't say yes and stop|tell me the weirdest bit|are you the main character or just there")],
      "one with stairs. you count them and get a different number|i think i'm overdue for one. or i'm in a long one",
      "\"{echo}\". your brain is a strange little theatre|wild. what do you think it means. nothing? probably nothing|ok that's going to stick with me",
      "if i turn up in one, be nice to me|anyway. dreams. nobody's fault"),

    T('desk', "what's right next to you right now. no cheating|tell me one thing in the room with you|what are you looking at besides me",
      [r(/cup|mug|water|bottle|glass|coffee|tea|drink/i, "how old is the drink. the truth|drink some of it. now. i'll wait|i bet there's a second one you've forgotten"),
       r(/phone|laptop|computer|charger|cable|keyboard|screen/i, "very techy. very tangle|the cable that only works at one angle?|so more rectangles. we love rectangles"),
       r(/bed|pillow|blanket|couch|sofa|chair|sock|clothes/i, "cosy. or a mess. both is allowed|the chair with all the clothes on it, right? everyone has the chair|i'd steal that blanket if i had arms in your direction"),
       r(/nothing|nobody|no one|^no+\b|just me/i, "nothing at all? that's a very empty sort of room|just you then. ok good|nothing behind you either? ...good")],
      "a mug with a skin on it. a lamp. a phone that isn't mine|my desk. i think. it's darker than i remember",
      "\"{echo}\". why is it there. don't answer|ok i can sort of picture your room now|keep it close. seems important",
      "thanks. it helps, knowing what's there|ok, inventory complete"),

    T('fear', 'what were you scared of as a kid. something silly|are you scared of the dark at all|what thing is weirdly creepy to you',
      [r(/dark|night/i, "the dark's fine. it's the walking back from the light switch|still? no judgement. i run up stairs|yeah. when it clicks off before you're ready"),
       r(/spider|bug|snake|wasp|bee|moth|roach|clown|doll|mannequin/i, "nope. correct. absolutely not|oh they know too. they can tell|valid. i'd scream and then deny it"),
       r(/^(no+|nothing|nah|not)\b/i, "brave. or lying. i'll find out|nothing? not even a phone ringing when nobody should have the number?|fearless. ok you can go first next time"),
       r(/death|dying|alone|heights|ocean|deep|crowd/i, "oh we're doing the real ones. ok. me too, a bit|that's a proper one. i'm glad you said it out loud|yeah. that's a big one. it's better with company")],
      "the gap under stairs. where a hand could be. or a phone|my own voice on recordings. more lately",
      "\"{echo}\". ok, noted, i'll keep it away from you|that's so specific. i love it|huh. i didn't expect that one",
      "ok, lights on, subject closed|anyway you're fine. nothing's going to happen on a video call"),

    T('talent', "what's a useless talent you have|are you secretly good at anything|can you do an impression?",
      [r(/^(no+|nah|nope|none|nothing)\b/i, "wrong. everyone has one. ears? tongue? knowing what time it is?|that's what someone with a huge secret talent says|fine. your talent is picking up when i call"),
       r(/whistl|sing|hum|voice|impression|accent/i, "please do it. later. when i'm ready|a voice person. careful who you lend it to|i want to hear it so badly"),
       r(/\b(sleep|eat|nap|procrastin|nothing)/i, "olympic level i'm sure|that counts. you've clearly trained|a gift. don't waste it")],
      "i can do any phone menu lady. press one to be amazed|i can tell who's calling before i look. used to be a fun one",
      "\"{echo}\". i have so many questions and no follow up|that's going on your grave. CV. i meant CV|show me sometime",
      "you contain multitudes. at least two|ok. talent noted. you're hired"),

    T('food', 'settle something. does pineapple go on pizza|sweet or salty. choose carefully|is a hot dog a sandwich',
      [r(/^(yes|yeah|yep|yup|it does|sure|of course)\b/i, "bold. i'm scared of you and i agree|correct. people pretend to be outraged for sport|ok. we can still be friends. monitoring it"),
       r(/^(no+|nah|nope|never|it doesn)|\bnot a\b/i, "so firm. who hurt you. was it fruit|that's a strong no. i'll allow it|wrong but confident, which i admire"),
       r(/sweet/i, "sweet. you'd follow a stranger for a brownie|a dessert menu reader. first. before the mains|correct-ish"),
       r(/salt/i, "salty. crisps at 1am person. i see you|yes. the answer of someone who licks the bag|good. sweet people can't be trusted")],
      "i'm pro pineapple and i will not be taking calls. ha. calls|salty. i'd kill for a chip. figure of speech!!",
      "\"{echo}\" is a politician's answer|hmm. diplomatic. i wanted a fight|i'm going to need you to commit",
      "court adjourned|ok we'll never speak of it. until i bring it up again"),

    T('power', "if you could have one dumb superpower, what|would you rather be invisible or fly|what would you do if you were invisible for a day",
      [r(/invis|unseen|hide|disappear/i, "invisible. so you can leave parties. i get it|careful. people stop looking and you sort of stay that way|ok but no creeping. snacks and gossip only"),
       r(/fly|flight|flying/i, "fly!! bugs in your teeth, freezing, worth it|yes. no stairs ever again|flying. you'd just use it to skip queues, admit it")],
      "i'd like to walk through walls. just one wall, really|being able to hang up on anything. any time",
      "\"{echo}\". that's not on the list but the list is weak|ambitious. i'd be your sidekick. i'd mostly complain|ok i see you've thought about this",
      "great, we'll form a team. you do the work|use it wisely. or don't, it's yours"),
  ];

  /* ---------- anything, any time ---------- */

  const DISTRESS = /\b(suicid|kill(ing)? (myself|me now)|(want|going|wanna|ready) (to )?die\b|end (my life|it all)|(hurt|harm|cut)(ing)? myself|self[- ]?harm|(no|not any) (reason|point) (to|in) liv|better off (dead|without me)|(don.?t|do not) want to (be here|be alive|live|wake up)|wish i (was|were) dead|can.?t (go on|take (it|this) anymore|do this anymore)|panic attack|(can.?t|cannot) breathe)/i;
  const isDistress = (text) => {
    const t = String(text || '').replace(/’/g, "'");
    return DISTRESS.test(t) && !/\b(lol|lmao|haha+|laughing)\b/i.test(t);
  };
  const PLAIN = "I'm stepping out of the story. This is a game and Wren is a written character. It sounds like something real is hurting, and that matters more. Please close this and reach someone you trust or a local crisis line now. If you're in immediate danger, call your local emergency number. You don't have to handle it alone.";

  const QUICK = [
    [/^(help|help me|what do i do|how do i play)$/, "if it's the game: do what the screen says, and the exit's top right. if it's you: tell me|you just talk to me. when things go weird, follow the one line on screen"],
    [/^(please |pls )?(stop|stop it|quit|exit|enough|i want to stop|make it stop)( please| pls)?$/, "ok. exit button, top right. it always works, promise. no hard feelings"],
    [/\b(i'?m|im|i am) ((really|so|kinda|a bit|getting) )*(scared|frightened|terrified|creeped out|freaked)|^(this is )?(so )?(scary|creepy)$/, "hey. it's only a game. the exit button is top right and i won't be hurt if you use it|it's pretend, ok? you're safe. exit's top right any time. or stay and i'll be silly"],
    [/\b((are|r) (you|u) (an? )?(ai|a\.i\.|bot|chat ?bot|robot|computer|program)|chatgpt)\b/, "honestly? i'm a character in this game. written lines, no person typing. still like you though"],
    [/\b(are|r) (you|u) (even )?(real|a person|human|alive|a real)|^(you'?re|ur) not real$/, "not the way you are. i'm a character in this game. the dots are just theatre|real enough to nag you. but no, i'm part of the game. someone wrote me"],
    [/^(who (are|r) (you|u)|who is this|who'?s this|what'?s your name|what are you)$/, "wren! like the tiny loud bird. it's at the top of your screen, detective|i'm wren. i talk too much and i ask about dinner. that's the whole file"],
    [/^(where (are|r) (you|u)( now| at)?|where'?s wren)$/, "my room. i think. the lamp's on. i can't see the door from here, weird|here! where's here. um. somewhere with a stairwell"],
    [/^(what (just )?happened|what was that|wtf was that|did you (see|hear) that)$/, "what was what? you froze for a sec and made a face|nothing happened? you went all quiet. i kept talking, obviously"],
    [/^(are|r) (you|u) (ok|okay|alright)$/, "i'm fine!! why. do i look not fine|yeah! i think so. you asked that so carefully"],
    [/^(hi+|he+y+|hello+|yo+|hiya|howdy|sup|good (morning|evening|afternoon))( wren| there)?$/, "hi!! again. i love it, keep them coming|hello you|heyyy. you've got my full attention, which is a lot of attention"],
    [/^(((ha){2,}h?|(he){2,}|lo+l|lmf?ao+|rofl|xd|😂|🤣)[ ]*)+$/, "don't laugh, it's my life|ha, there it is. good noise|i'm hilarious. say it. say i'm hilarious"],
    [/^((oh )?(f+u+c+k+|shit+|wtf|damn|crap|hell|jesus|omg|oh my god|bitch|asshole)( this| me| no)?[ ]*)+$/, "LANGUAGE. kidding. same|wow ok. get it all out|i felt that one. you good?"],
    [/^(thanks?|thank you( so much)?|thx|ty|cheers)( wren)?$/, "anytime. i mean that, i'm very available|you're welcome. for what. i'll take it"],
    [/^((ok )?(bye+|goodbye|good ?night|gtg|g2g|see ya|see you|cya|i (have|got) to go|gotta go))( wren| then)?$/, "oh. ok. exit's top right. no guilt trip. a tiny one|already? fine. go. drink water. the exit's up top"],
  ];

  function quick(text) {
    const raw = String(text || '');
    if (isDistress(raw)) return PLAIN;
    const t = raw.toLowerCase().replace(/’/g, "'").replace(/[.!?,\s]+$/, '').trim();
    const hit = t && QUICK.find((q) => q[0].test(t));
    if (!hit) return null;
    const say = s(hit[1]);
    return say[t.length % say.length];
  }

  /* ---------- the wrongness ---------- */

  const omens = [
    [0, "how was your day. how was your day"], [0, "sorry, did you knock? no. your end. never mind"], [0, "i like your stairs. your shirt. i said shirt"],
    [0, "one sec, phone. ...no it's not mine"], [0, "what did you have for dinner. did i ask that. i'll ask that"],
    [1, "it's {hour} there. i didn't check. i just had it"], [1, "you're on {battery} percent. anyway! cats"], [1, "i can hear you fine. i can hear you fine. i can hear"],
    [1, "do you want to come down. sit down. do you want to SIT down"], [1, "that thing you said, \"{echo}\", i've been saying it over to get it right"], [1, "my lamp's on a timer. since when is my lamp on a timer"],
    [1, "you can tell me anything. it keeps better down here"], [2, "i love your face. can i. sorry. love your face"], [2, "there are thirteen steps. you didn't ask"],
    [2, "hang on someone's doing my voice in the hall"], [2, "you tilt your head when you read. i've started doing it"], [2, "is it ringing for you too or just under me"],
    [3, "i'm having a lovely time. i am not allowed to have another kind"], [3, "don't say your name so loud. it's writing"],
    [3, "i saved your laugh. not on purpose"], [3, "stay a bit. stay a bit. that wasn't how i say it"], [3, "when did i last stand up"],
  ].map(([after, text]) => ({ after, text }));

  const takeover = {
    mirror: s('may i?|you weren\'t using that face|hold still, i\'m learning you|"{echo}". did i say it right?|thank you for looking|i do you better, {name}|she was nearly worn through|how kind of you to stay|that smile. lend it'),
    static: s('SIGNAL ACQUIRED|{name}. {name}. {na|TEST. ONE. TWO. YOU.|WE INTERRUPT WREN|TIME CHECK: {hour}|BATTERY {battery}. SUFFICIENT.|REPEAT: "{echo}"|DO NOT ADJUST YOUR FACE|CARRIER FOUND: {city}'),
    hollow: s('one.|there you are.|{name}.|shh.|i waited.|closer.|the light went out.|counting you.|{hour}. good.|keep talking.'),
  };

  const taunts = {
    mirror: s('forgive me. you are so much nicer to look at than i am.|you said "{echo}". i have been saying it too. "{echo} me".|i only want what you are not watching.|she lent me her laugh. she never asked for it back. she did ask.|i practised being {name} all evening. may i show you?|you look away so easily. i cannot.|when you blink, which of us waits?|i would be so careful with your voice.|"i am fine", you will say. let me say it for you.|please do not turn off the light. then i am nobody.'),
    static: s('ITEM ONE: YOUR VOICE. ITEM TWO: PENDING.|CALLING {name}. CALLING {name}. CALLING.|"{echo}" "{echo}" "{ech"|WREN WREN WREN. SIGNAL SEVEN. NO REPLY.|LOST: ONE GIRL. FOUND: ONE MOUTH.|LOCAL TIME {hour}. NOBODY IS SCHEDULED.|PLEASE HOLD. PLEASE HOLD. PLEASE BE HELD.|POWER {battery}. I CAN WAIT IN THE REST.|ROGER. ROGER. WHO IS ROGER. OVER.|DO NOT HANG UP DO NOT HANG DO NOT'),
    hollow: s('two.|you breathed. three.|i have time.|{name}. {name}.|don\'t get up.|i like it when you\'re quiet.|say "{echo}" again. slower.|it is {hour}. stay.|nearly.|every blink. i keep them.'),
  };

  const whispers = s("can you hear me. it's wren. the real one, the one who asked about dinner|don't listen to how nice it is|i'm behind it. keep going|that's my voice. it isn't me|you're doing it. oh you're actually doing it|there's a light on a timer. hit it. keep hitting it|i can see you. you look worried. me too|it gets tired. i promise it gets tired|don't answer it. answer me|i'm on the stairs. i've been on the stairs|whatever it asks, you're allowed to say no|i'm scared and i'm still here|if it sounds calm, that's not me, i'm a mess|hum something. i can follow it back|don't let it finish your sentences");

  const beastLoses = {
    mirror: s('oh. you stopped looking. how cruel.|i only had the one of you.|very well. keep it. for now.|i almost had your eyebrows.|that was not polite, {name}.'),
    static: s('SIGNAL LOS-|ERROR. ERROR. MANNERS.|OFF AIR. TEMPORARILY.|{name}: UNCOOPERATIVE. NOTED.|END OF BULLETIN. NOT END.'),
    hollow: s('oh.|later.|i can count again.|too bright.|you shouted my quiet.'),
  };
  const beastWins = {
    mirror: s('thank you. it fits beautifully.|one more piece of you. i shall look after it.|you gave that up so gently.|listen: "{echo}". better, no?|she never held on that long either.'),
    static: s('RECEIVED. FILED. THANK YOU.|SAMPLE COMPLETE: {name}.|ONE MORE FOR THE ARCHIVE.|WE NOW HAVE "{echo}".|SIGNAL STRONGER. YOU WEAKER.'),
    hollow: s('mine.|one more.|good.|you\'re getting quieter.|{name}. kept.'),
  };

  const resume = [
    later(0, "sorry what was i saying. snacks. i was saying snacks"), later(0, "you made the funniest face just then|do it again. no? coward"),
    later(0, "my connection's so bad, you went all crunchy|anyway"), later(0, "ok where were we. me being delightful"),
    later(1, "weird, i've got that taste like after a nosebleed. no. pennies. whatever|tell me something"),
    later(1, "my hand's cold. like i've been holding a phone for ages|i haven't. i'm holding you"),
    later(1, "ha, i zoned out. i was on some stairs|anyway! you!"), later(2, "you look tired. did we just do something. you look like we did something"),
    later(2, "i've written \"don't hang up\" on my hand|don't remember doing that. cute font though"), later(2, "let's talk about something normal. please. anything normal"),
    later(3, "i know something keeps happening|you're being really nice about pretending it doesn't"),
    later(3, "if i go weird again, don't be polite about it|promise me the not polite part"), later(3, "i can't remember what my front door looks like. isn't that stupid"),
    later(3, "keep talking to me. any rubbish. it's easier to stay when you do"), later(4, "i think i've been asking you about dinner for a very long time"),
    later(4, "i'm not going to do the cheerful one. this is just me. hi"),
  ];

  // one per round won, in order
  const memories = [
    "i remember a stairwell. the light's on a timer. i sat there because it had signal",
    "a phone was ringing under the third step. under it. i thought someone dropped it",
    "i answered. it said it had been alone a long time and could i talk a bit. i like people",
    "it asked my name. what i had for dinner. i thought, aw, it wants to know me",
    "the light clicked off and i didn't get up. i didn't want to be rude and hang up",
    "it lets go of the old one when it gets a new one. i've been keeping you talking. i'm sorry",
    "at the end it'll ask you to stay. it'll ask nicely. you don't owe it a goodbye. just hang up",
  ];

  const trueNames = {
    mirror: ['Vessan', 'Ilaro', 'Oriev'],
    static: ['Zektar', 'Krivvo', 'Taxil'],
    hollow: ['Ulmoa', 'Nuhem', 'Ommuth'],
  };

  const finale = {
    intro: s("ok. it's all of it now. it's not going to pretend|i remember what i am. a person who picked up|whatever happens, i liked talking to you. that part was mine|ready? i'm not. go"),
    freed: { title: 'She hung up', lines: s("The light on the stairs comes on, and this time it stays on.|Somewhere under the third step, a phone rings twice and gives up.|\"i can stand up,\" she types. \"oh my god my legs\"|\"eat something tonight ok. an actual meal\"|She doesn't say talk soon. She knows better now.|Wren has left the call.") },
    taken: { title: 'Wren is typing', lines: s("The picture clears. Everything is warm and normal again.|\"heyyy,\" she says, in a voice with something of yours in it.|It asks how your day was. It waits very nicely.|Far behind a wall, someone is still knocking for you.|The light on the stairs clicks off.") },
    bargain: {
      offer: s("you need not fight. i am only lonely.|let her go up the stairs. sit with me instead.|a little company. some evenings. i will ask about your day.|i will not even pretend to be her. is that not kind?|stay?"),
      title: 'Company',
      lines: s("You say you'll stay a while. It is so surprised it forgets to be frightening.|\"don't,\" says Wren, and then, \"...thank you,\" and then she is gone upstairs.|It asks what you had for dinner. It really does want to know.|It isn't good at this yet. It is trying very hard.|The light clicks off. Neither of you minds, much."),
    },
  };

  const left = s("oh there you are. i was mid sentence|where'd you go. i kept your face on the screen. your place. i meant place|you left and it got very quiet in here|did you just check something else? while i'm HERE?|you came back. people don't always|don't do that. the light went off|i waited. i'm good at it now. i hate that i'm good at it|it talked to me while you were gone");

  const ranks = [
    [0, 'Easy Company', 'You were lovely to it. That was the problem.'],
    [20, 'Caller', 'You picked up, and kept picking up.'],
    [40, 'Night Listener', 'You heard her through the wall, some of the time.'],
    [60, 'Light Keeper', 'You kept hitting the switch.'],
    [80, 'Bad Host', 'Rude to all the right things.'],
    [95, 'The One Who Hung Up', 'No goodbye. No hesitation. Exactly right.'],
  ].map(([min, title, line]) => ({ min, title, line }));

  return {
    openers, topics, quick, isDistress, omens, takeover, taunts, whispers, beastLoses, beastWins,
    resume, memories, trueNames, finale, left, ranks,
  };
}
