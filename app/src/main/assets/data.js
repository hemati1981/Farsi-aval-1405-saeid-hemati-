const LESSONS = [
  {
    id: 1,
    title: "درس ۱: آب و باران",
    letters: ["آ", "ا", "بـ", "ب"],
    image: "images/lesson1.jpg",
    audio: "lesson1_intro",
    rewardCoins: 30,
    cards: [
      { word: "آب", parts: "آ + ب", note: "صدای آ اول و ب آخر" },
      { word: "بابا", parts: "بـا + بـا", note: "بـ غیرآخر + ا غیرآخر" },
      { word: "باران", parts: "بـا + ران", note: "بـ غیرآخر + ا" },
      { word: "آباد", parts: "آ + بـاد", note: "آ اول + بـ غیرآخر" }
    ],
    quiz: [
      {
        type: "choice",
        question: "کدام کلمه با صدای «آ» شروع می‌شود؟",
        hint: "به اول کلمه‌ها نگاه کن!",
        options: ["آب", "بابا", "باد", "باران"],
        answer: "آب"
      },
      {
        type: "choice",
        question: "در کلمه «باران»، نشانه «بـ» کجا آمده است؟",
        hint: "به شکل بـ غیرآخر دقت کن",
        options: ["اول کلمه", "آخر کلمه", "اصلاً ندارد", "وسط کلمه"],
        answer: "اول کلمه"
      },
      {
        type: "builder",
        question: "با بخش‌ها کلمه «بابا» را بساز!",
        hint: "به ترتیب لمس کن",
        target: ["بـا", "بـا"],
        tiles: ["بـا", "آ", "بـا", "ب"]
      }
    ]
  },
  {
    id: 2,
    title: "درس ۲: ابر و باد",
    letters: ["اَ", "ـَ", "د"],
    image: "images/lesson2.jpg",
    audio: "lesson2_intro",
    rewardCoins: 40,
    cards: [
      { word: "اَبر", parts: "اَ + بـر", note: "نشانه اَ اول کلمه" },
      { word: "باد", parts: "بـا + د", note: "پایان کلمه با نشانه د" },
      { word: "داد", parts: "دا + د", note: "دو نشانه د در یک کلمه" },
      { word: "بَد", parts: "بَـ + د", note: "صدای ـَ روی حرف بـ" }
    ],
    quiz: [
      {
        type: "choice",
        question: "کدام کلمه با نشانه «اَ» شروع می‌شود؟",
        hint: "کلمه‌ای که در آسمان می‌بارد!",
        options: ["اَبر", "باد", "آب", "داد"],
        answer: "اَبر"
      },
      {
        type: "choice",
        question: "در کلمه «باد»، آخرین نشانه چیست؟",
        hint: "صدای آخر را با دقت بخوان",
        options: ["د", "آ", "بـ", "اَ"],
        answer: "د"
      },
      {
        type: "builder",
        question: "با نشانه‌ها کلمه «باد» را بساز!",
        hint: "اول بـا و بعد د",
        target: ["بـا", "د"],
        tiles: ["د", "بـا", "اَ", "آ"]
      }
    ]
  },
  {
    id: 3,
    title: "درس ۳: مدرسه و کلاس",
    letters: ["مـ", "م", "سـ", "س"],
    image: "images/lesson3.jpg",
    audio: "lesson3_intro",
    rewardCoins: 50,
    cards: [
      { word: "مَدرِسه", parts: "مَـ + درِ + سـه", note: "مـ غیرآخر و سـ غیرآخر" },
      { word: "کِلاس", parts: "کِـ + لا + س", note: "س آخر در پایان کلمه" },
      { word: "سَبَد", parts: "سَـ + بَـ + د", note: "سـ غیرآخر در اول کلمه" },
      { word: "مادَر", parts: "ما + دَر", note: "مـ غیرآخر + ا" }
    ],
    quiz: [
      {
        type: "choice",
        question: "کدام کلمه با «مـ» شروع می‌شود؟",
        hint: "جایی که به آن می‌رویم تا درس بخوانیم",
        options: ["مدرسه", "سبد", "کلاس", "باران"],
        answer: "مدرسه"
      },
      {
        type: "choice",
        question: "در کلمه «کلاس»، کدام نشانه آخر آمده است؟",
        hint: "شکل کامل نشانه در آخر کلمه",
        options: ["س", "م", "د", "ب"],
        answer: "س"
      },
      {
        type: "builder",
        question: "کلمه «سبد» را بساز!",
        hint: "سَـ + بَـ + د",
        target: ["سَـ", "بَـ", "د"],
        tiles: ["بَـ", "د", "سَـ", "مـ"]
      }
    ]
  }
];

const UPCOMING_PREVIEW = [
  { id: 4, title: "درس ۴: توت و انار", letters: "او، و، تـ، ت، ر" },
  { id: 5, title: "درس ۵: دریا و ایران", letters: "نـ، ن، ایـ، یـ، ی" }
];

const SHOP_ITEMS = [
  { id: "star", icon: "🌟", name: "ستاره طلایی", price: 20 },
  { id: "pencil", icon: "✏️", name: "مداد جادویی", price: 30 },
  { id: "crown", icon: "👑", name: "تاج باهوش‌ها", price: 50 },
  { id: "trophy", icon: "🏆", name: "جام قهرمان الفبا", price: 80 }
];
