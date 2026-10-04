import 'dart:math';

/// "Translations" of the horse's sounds, shown in the little caption box on
/// the selection card whenever a clip with sound plays. Purely cosmetic
/// flavour text — the horse is not actually being interpreted — so the lines
/// are picked at random rather than tied to any real meaning.
///
/// Pass a seeded [Random] for picks that repeat, as tests want.
class HorseDialogue {
  HorseDialogue({Random? random}) : _random = random ?? Random();

  final Random _random;

  /// Said over the greeting's two neighs, picked as a distinct pair so the
  /// same line never appears twice in one greeting. All love, for the owner,
  /// with a horse emoji and a heart emoji mixed into every line.
  static const List<String> greetingLines = [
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
  ];

  /// Said over a single nudge — mild, attention-seeking mischief.
  static const List<String> nudgeLines = [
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
  ];

  /// Said on a rear-up — the extreme, "that's it, I'm done" reaction to a
  /// double tap or a third nudge in a row.
  static const List<String> angryLines = [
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
  ];

  /// Two distinct greeting lines, one for each neigh in the clip.
  List<String> twoGreetings() {
    final pool = List<String>.from(greetingLines)..shuffle(_random);
    return [pool[0], pool[1]];
  }

  String randomNudge() => nudgeLines[_random.nextInt(nudgeLines.length)];

  String randomAngry() => angryLines[_random.nextInt(angryLines.length)];
}
