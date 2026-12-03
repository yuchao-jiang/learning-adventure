(function(root){const data=[
  {
    "id": "sharing",
    "title": "Teddy’s snack plates",
    "icon": "🧸",
    "intro": "Tap a bowl to share the treats.",
    "skill": "Equal sharing",
    "subject": "Maths",
    "outcome": "MA1-FG-01",
    "tasks": [
      {
        "id": "share-8",
        "kind": "sharing",
        "text": "Share 8 treats equally between 2 bowls.",
        "total": 8,
        "bowls": 2,
        "hint": "Give one treat to each bowl in turn. Keep going until all the treats are shared.",
        "why": "Each bowl has 4 treats. All 8 are used and both bowls have the same number.",
        "answer": 0,
        "options": [
          "Equal groups: [4, 4]",
          "A different sharing arrangement"
        ],
        "answerDescription": "Equal groups: [4, 4]"
      },
      {
        "id": "share-9",
        "kind": "sharing",
        "text": "Share 9 flowers equally between 3 vases.",
        "total": 9,
        "bowls": 3,
        "hint": "Give one flower to each vase in turn. Look for the same number in every vase.",
        "why": "Each vase has 3 flowers: 3 + 3 + 3 = 9. Fair sharing uses them all equally.",
        "answer": 0,
        "options": [
          "Equal groups: [3, 3, 3]",
          "A different sharing arrangement"
        ],
        "answerDescription": "Equal groups: [3, 3, 3]"
      }
    ]
  },
  {
    "id": "quarters",
    "title": "Ribbon designer",
    "icon": "🎀",
    "intro": "Colour and spot one quarter.",
    "skill": "Length fractions",
    "subject": "Maths",
    "outcome": "MA1-GM-03",
    "tasks": [
      {
        "id": "quarter-colour",
        "kind": "quarter",
        "text": "This ribbon has 4 equal parts. Colour ONE QUARTER. Tap a part to colour it; tap again to clear it.",
        "options": [
          "One of four equal parts coloured",
          "A different amount coloured"
        ],
        "hint": "One quarter means one of four equal parts.",
        "why": "One of the four equal parts is one quarter. Any single part can be coloured.",
        "answer": 0
      },
      {
        "id": "quarter-spot",
          "reportContext": "Ribbon A has one of three equal parts coloured; B has one of four equal parts coloured; C has two of four equal parts coloured.",
        "kind": "ribbons",
        "text": "Which ribbon has ONE QUARTER coloured?",
        "options": [
          "Ribbon A",
          "Ribbon B",
          "Ribbon C"
        ],
        "answer": 1,
        "hint": "Find four equal parts, with just one coloured.",
        "why": "Ribbon B has 1 of 4 equal parts coloured. A has 1 of 3, and C has 2 of 4."
      }
    ]
  },
  {
    "id": "packs",
    "title": "Open a sticker pack",
    "icon": "🌟",
    "intro": "Open a ten. Count what changes.",
    "skill": "Place value",
    "subject": "Maths",
    "outcome": "MA1-RWN-02",
    "tasks": [
      {
        "id": "packs-32",
        "kind": "packs",
        "text": "32 stickers: 3 packs of ten and 2 loose. Open ONE pack. How many loose stickers are there now?",
        "packs": 3,
        "loose": 2,
        "options": [
          "2",
          "12",
          "22"
        ],
        "answer": 1,
        "hint": "One pack has ten stickers. Those ten join the loose stickers.",
        "why": "There are 12 loose stickers and 2 unopened packs. The total is still 32."
      },
      {
        "id": "packs-24",
        "kind": "packs",
        "text": "24 stickers: 2 packs of ten and 4 loose. Open ONE pack. How many loose stickers are there now?",
        "packs": 2,
        "loose": 4,
        "options": [
          "14",
          "4",
          "24"
        ],
        "answer": 0,
        "hint": "Opening a pack does not add stickers. Its ten become loose.",
        "why": "There are 14 loose stickers and 1 unopened pack. The total is still 24."
      }
    ]
  },
  {
    "id": "reference",
    "title": "What does “it” mean?",
    "icon": "🔎",
    "intro": "Find the thing the message means.",
    "skill": "Pronoun reference",
    "subject": "English",
    "outcome": "EN1-RECOM-01",
    "tasks": [
      {
        "id": "it-cup",
        "kind": "objects",
        "context": "Mia picked up a cup. “Put it beside Teddy,” she said.",
        "text": "Tap the thing “it” means.",
        "options": [
          "The cup",
          "Teddy"
        ],
        "icons": [
          "☕",
          "🧸"
        ],
        "answer": 0,
        "hint": "What did Mia pick up? That is the thing she wants to put down.",
        "why": "“It” means the cup. Mia picked up the cup and then spoke about moving it."
      },
      {
        "id": "it-kite",
        "kind": "objects",
        "context": "Zoe found a kite. She hung it beside the door.",
        "text": "Tap the thing “it” means.",
        "options": [
          "The door",
          "The kite"
        ],
        "icons": [
          "🚪",
          "🪁"
        ],
        "answer": 1,
        "hint": "Which thing did Zoe find and hang up?",
        "why": "“It” means the kite. The door tells us where she hung it."
      }
    ]
  },
  {
    "id": "connections",
    "title": "But or so?",
    "icon": "☀️",
    "intro": "Join two ideas.",
    "skill": "Contrasting ideas and cause/effect",
    "subject": "English",
    "outcome": "EN1-RECOM-01",
    "tasks": [
      {
        "id": "so-rain",
        "kind": "choice",
        "context": "Rain starts to fall. The friends go inside to stay dry.",
        "text": "It is raining, ___ we go inside.",
        "options": [
          "but",
          "so"
        ],
        "answer": 1,
        "hint": "Going inside is the result of the rain. Which word links a result?",
        "why": "“So” links an event with its result: it rains, so the friends go inside."
      },
      {
        "id": "but-shade",
        "kind": "choice",
        "context": "Zoe likes sitting in the sun. Taylor likes sitting in the shade.",
        "text": "Zoe likes the sun, ___ Taylor likes the shade.",
        "options": [
          "but",
          "so"
        ],
        "answer": 0,
        "hint": "Their choices are different. This is a contrast, not a result.",
        "why": "“But” links the different choices. Taylor’s choice is not caused by Zoe’s choice."
      }
    ]
  },
  {
    "id": "reading",
    "title": "Make a tiny story",
    "icon": "📚",
    "intro": "Read a little. Choose your ending.",
    "skill": "Shared reading and imaginative language",
    "subject": "English",
    "outcome": "EN1-OLC-01",
    "tasks": [
      {
        "id": "story-fox",
        "kind": "creative",
        "text": "A fox found a box. Inside was a ___.",
        "options": [
          "hat",
          "moon",
          "sandwich"
        ],
        "icons": [
          "🎩",
          "🌙",
          "🥪"
        ],
        "hint": "Try reading fox and box. You can read together. Choose any ending you like.",
        "why": "That is your story! Read it together and say what happens next. Any ending is welcome."
      },
      {
        "id": "story-cat",
        "kind": "creative",
        "text": "A cat sat on a mat. Then it saw a ___.",
        "options": [
          "frog",
          "cake",
          "boot"
        ],
        "icons": [
          "🐸",
          "🍰",
          "🥾"
        ],
        "hint": "Cat and mat rhyme. Read what you can, then ask for help if you like.",
        "why": "Your ending is saved. Tell someone what the cat does next. This story has no wrong ending."
      }
    ]
  }
];root.LittlePracticeData=data;if(typeof module!=="undefined")module.exports=data;})(globalThis);
