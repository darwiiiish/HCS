import 'dart:math';

import 'app_language.dart';

/// "Translations" of the horse's sounds, shown in the little caption box on
/// the selection card whenever a clip with sound plays. Purely cosmetic
/// flavour text — the horse is not actually being interpreted — so the lines
/// are picked at random rather than tied to any real meaning, from the pool
/// for the language the app is in.
///
/// Pass a seeded [Random] for picks that repeat, as tests want.
class HorseDialogue {
  HorseDialogue({Random? random}) : _random = random ?? Random();

  final Random _random;

  /// Two distinct greeting lines, one for each neigh in the clip.
  List<String> twoGreetings(AppLanguage language) {
    final pool = List<String>.from(_lines(language).greetings)
      ..shuffle(_random);
    return [pool[0], pool[1]];
  }

  String randomNudge(AppLanguage language) => _pick(_lines(language).nudges);

  String randomAngry(AppLanguage language) => _pick(_lines(language).angry);

  String _pick(List<String> lines) => lines[_random.nextInt(lines.length)];

  static DialogueLines _lines(AppLanguage language) => switch (language) {
    AppLanguage.english => english,
    AppLanguage.arabic => arabic,
    AppLanguage.hebrew => hebrew,
  };

  static const english = DialogueLines(
    greetings: [
      'Hello, my owner! 🐴💕',
      'I missed youuuu! 🥰🐎',
      'You came back for me! ❤️🐴',
      'My heart just did a happy trot! 💓🐎',
      "You're my favorite human, forever! 💖🐴",
      'Love you to the moon and back — neigh! 🌙💕🐴',
      'Best hug I never got, but I still love you! 🤍🐎',
      'You plus me equals stable love. 🐴❤️',
      "I'd gallop across the whole yard for you! 🏇💗",
      "My nicker says 'I love you' in horse. 💞🐴",
      'You make my tail swish with joy! 💕🐎',
      'Home is your hug, always. 🥰🐴',
      'I saved all my love-neighs for you! 💖🏇',
      'Every day with you is a good hay day, my love! 💕🐴',
      "You're the carrot to my heart. 🥕❤️🐴",
      'I whinny "I love you" every time you walk in! 💓🐎',
      'My heart gallops when I see you! 💗🏇',
      'Forever your favorite four-legged sweetheart. 🐴💘',
      "You had my heart at 'hello, horse!' 😍🐴",
      'Nuzzles and neighs, all for you! 🥰🐎',
      'I love you more than my morning hay! 💕🐴',
      "You're stuck with my heart now. 🐴❤️",
      'My whole heart neighs for you! 💖🏇',
      "Home isn't a place, it's you and me. 💞🐴",
    ],
    nudges: [
      'Hey! Pay attention to me!',
      'Stop it, please!',
      'Excuse you, that tickles!',
      'Rude. Do it again.',
      'Was that supposed to be a pet?',
      "One more time and I'm telling the stable cat.",
      'I felt that. I have opinions about it.',
      'Poke me again, I dare you.',
      'That is my personal space, thank you.',
      'Ooh, a little to the left next time.',
      "I'm ticklish there, watch it!",
      'Snort. That is my professional review of that.',
      'Careful — I bite. Said no horse ever.',
      'Is that a treat? No? Then why are you touching me.',
      "Hmph. I'll allow it. This time.",
      'Nudge received. Processing feelings.',
      'You woke the diva.',
      'A gentleman asks before he pokes.',
      'I was napping standing up, thank you very much.',
      "Fine, but only because it's you.",
    ],
    angry: [
      "OKAY, THAT'S ENOUGH!",
      'Back off, human!',
      'I WARNED you!',
      'Do that again and see what happens!',
      'This is a stable, not a petting zoo!',
      'I am NOT a trampoline!',
      "Watch it! I have hooves and I'm not afraid to use them!",
      "You've officially tested my patience!",
      "That's it, I'm rearing up on principle!",
      'NEIGHHH! Personal space, please!',
      'I said stop, not "do it twice"!',
      "You want drama? I'll give you drama!",
      'Consider this your final warning!',
      "Alright, tough guy — let's see who's bigger!",
      "I'm cute, but I will absolutely rear up right now!",
    ],
  );

  static const arabic = DialogueLines(
    greetings: [
      'مرحبًا يا صاحبي! 🐴💕',
      'اشتقت إلييييك! 🥰🐎',
      'لقد عدت من أجلي! ❤️🐴',
      'قلبي يخبّ من الفرح! 💓🐎',
      'أنت إنساني المفضّل، إلى الأبد! 💖🐴',
      'أحبك حتى القمر والعودة — صهيييل! 🌙💕🐴',
      'أجمل عناق لم أحصل عليه، لكنني ما زلت أحبك! 🤍🐎',
      'أنت وأنا = حبّ في الإسطبل. 🐴❤️',
      'أعدو عبر الإسطبل كله من أجلك! 🏇💗',
      'حمحمتي تعني «أحبك» بلغة الخيول. 💞🐴',
      'تجعل ذيلي يتمايل من الفرح! 💕🐎',
      'بيتي هو حضنك، دائمًا. 🥰🐴',
      'ادّخرت كل صهيل الحب لك! 💖🏇',
      'كل يوم معك يوم تبن سعيد يا حبيبي! 💕🐴',
      'أنت جزرة قلبي. 🥕❤️🐴',
      'أصهل «أحبك» كلما دخلت! 💓🐎',
      'قلبي يعدو حين أراك! 💗🏇',
      'حبيبك ذو الأربع قوائم إلى الأبد. 🐴💘',
      'ملكت قلبي من أول «مرحبًا يا حصان!» 😍🐴',
      'لمسات وصهيل، كلها لك! 🥰🐎',
      'أحبك أكثر من تبن الصباح! 💕🐴',
      'قلبي صار ملكك الآن، لا مفرّ. 🐴❤️',
      'قلبي كله يصهل لك! 💖🏇',
      'البيت ليس مكانًا، إنه أنت وأنا. 💞🐴',
    ],
    nudges: [
      'هيه! انتبه لي!',
      'توقف، من فضلك!',
      'عفوًا، هذا يدغدغني!',
      'وقاحة. افعلها مرة أخرى.',
      'هل كانت هذه مداعبة؟',
      'مرة أخرى وسأشكوك لقطة الإسطبل.',
      'شعرت بذلك. ولديّ رأي فيه.',
      'انخزني مرة أخرى، أتحداك.',
      'هذه مساحتي الشخصية، شكرًا لك.',
      'أوه، إلى اليسار قليلًا في المرة القادمة.',
      'أنا أتدغدغ هناك، انتبه!',
      'نخير. هذا تقييمي المهني لما فعلت.',
      'احذر — أنا أعضّ. لم يقلها حصان قط.',
      'هل هذه مكافأة؟ لا؟ إذن لماذا تلمسني.',
      'همم. سأسمح بذلك. هذه المرة.',
      'تم استلام اللكزة. جارٍ معالجة المشاعر.',
      'لقد أيقظت النجم.',
      'النبيل يستأذن قبل أن ينخز.',
      'كنت أغفو واقفًا، شكرًا جزيلًا.',
      'حسنًا، فقط لأنه أنت.',
    ],
    angry: [
      'حسنًا، هذا يكفي!',
      'ابتعد أيها الإنسان!',
      'لقد حذّرتك!',
      'افعلها مرة أخرى وسترى ما سيحدث!',
      'هذا إسطبل، وليس حديقة للمداعبة!',
      'أنا لست ترامبولين!',
      'انتبه! لديّ حوافر ولا أخشى استخدامها!',
      'لقد استنفدت صبري رسميًا!',
      'انتهى الأمر، سأشبّ على قائمتيّ الخلفيتين من باب المبدأ!',
      'صهيييل! المساحة الشخصية من فضلك!',
      'قلت توقف، لا «افعلها مرتين»!',
      'تريد دراما؟ سأعطيك دراما!',
      'اعتبر هذا إنذارك الأخير!',
      'حسنًا أيها القوي — لنرَ من الأكبر!',
      'أنا لطيف، لكنني سأشبّ على قائمتيّ الخلفيتين حالًا!',
    ],
  );

  static const hebrew = DialogueLines(
    greetings: [
      'שלום, הבעלים שלי! 🐴💕',
      'התגעגעתי אלייייך! 🥰🐎',
      'חזרת בשבילי! ❤️🐴',
      'הלב שלי עשה טרוט של שמחה! 💓🐎',
      'אתה הבן אדם האהוב עליי, לתמיד! 💖🐴',
      'אוהב אותך עד הירח ובחזרה — היייהה! 🌙💕🐴',
      'החיבוק הכי טוב שלא קיבלתי, ועדיין אני אוהב אותך! 🤍🐎',
      'אתה ועוד אני שווה אהבת אורווה. 🐴❤️',
      'הייתי דוהר לאורך כל החצר בשבילך! 🏇💗',
      'הצהלה שלי אומרת "אני אוהב אותך" בשפת סוסים. 💞🐴',
      'אתה גורם לזנב שלי להתנפנף משמחה! 💕🐎',
      'הבית הוא החיבוק שלך, תמיד. 🥰🐴',
      'שמרתי את כל צהלות האהבה שלי בשבילך! 💖🏇',
      'כל יום איתך הוא יום של חציר טוב, אהובי! 💕🐴',
      'אתה הגזר של הלב שלי. 🥕❤️🐴',
      'אני צוהל "אני אוהב אותך" בכל פעם שאתה נכנס! 💓🐎',
      'הלב שלי דוהר כשאני רואה אותך! 💗🏇',
      'לנצח האהוב שלך על ארבע. 🐴💘',
      'כבשת את ליבי כבר ב"שלום, סוס!" 😍🐴',
      'ליטופי אף וצהלות, הכול בשבילך! 🥰🐎',
      'אני אוהב אותך יותר מהחציר של הבוקר! 💕🐴',
      'הלב שלי תקוע איתך עכשיו. 🐴❤️',
      'כל הלב שלי צוהל בשבילך! 💖🏇',
      'בית זה לא מקום, זה אתה ואני. 💞🐴',
    ],
    nudges: [
      'היי! תשים לב אליי!',
      'די, בבקשה!',
      'סליחה, זה מדגדג!',
      'חוצפה. תעשה את זה שוב.',
      'זה היה אמור להיות ליטוף?',
      'עוד פעם אחת ואני מספר לחתול של האורווה.',
      'הרגשתי את זה. יש לי דעות על זה.',
      'נו, תדחוף אותי שוב. אני מאתגר אותך.',
      'זה המרחב האישי שלי, תודה.',
      'אוו, קצת שמאלה בפעם הבאה.',
      'אני רגיש לדגדוגים שם, זהירות!',
      'נחירה. זו הביקורת המקצועית שלי על זה.',
      'זהירות — אני נושך. אמר אף סוס מעולם.',
      'זה חטיף? לא? אז למה אתה נוגע בי.',
      'הממ. ארשה את זה. הפעם.',
      'הדחיפה התקבלה. מעבד רגשות.',
      'העירות את הדיווה.',
      "ג'נטלמן שואל לפני שהוא דוחף.",
      'נמנמתי בעמידה, תודה רבה.',
      'בסדר, אבל רק כי זה אתה.',
    ],
    angry: [
      'אוקיי, זה מספיק!',
      'תתרחק, בן אדם!',
      'הזהרתי אותך!',
      'תעשה את זה שוב ותראה מה יקרה!',
      'זו אורווה, לא פינת ליטוף!',
      'אני לא טרמפולינה!',
      'זהירות! יש לי פרסות ואני לא מפחד להשתמש בהן!',
      'רשמית מיצית את הסבלנות שלי!',
      'זהו, אני מתרומם על הרגליים האחוריות מתוך עיקרון!',
      'היייהה! מרחב אישי, בבקשה!',
      'אמרתי די, לא "תעשה את זה פעמיים"!',
      'רוצה דרמה? אני אתן לך דרמה!',
      'תחשיב את זה כאזהרה אחרונה!',
      'בסדר, גיבור — בוא נראה מי יותר גדול!',
      'אני חמוד, אבל אני בהחלט אתרומם עכשיו!',
    ],
  );
}

/// One language's pools of lines.
class DialogueLines {
  const DialogueLines({
    required this.greetings,
    required this.nudges,
    required this.angry,
  });

  /// Said over the greeting's two neighs, picked as a distinct pair so the
  /// same line never appears twice in one greeting. All love, for the owner,
  /// with a horse emoji and a heart emoji mixed into every line.
  final List<String> greetings;

  /// Said over a single nudge — mild, attention-seeking mischief.
  final List<String> nudges;

  /// Said on a rear-up — the extreme, "that's it, I'm done" reaction to a
  /// double tap or a third nudge in a row.
  final List<String> angry;
}
