-- What each goal's "why" sheet says above its sources: the stable's, for
-- every horse (vital_settings.why_*), and a horse's own in place of it
-- (horses.goal_notes: {vital: {en, ar, he}}). {goal} stands for the number.

ALTER TABLE "vital_settings" ADD COLUMN "why_en" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "why_ar" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "why_he" TEXT NOT NULL DEFAULT '';

ALTER TABLE "horses" ADD COLUMN "goal_notes" JSONB NOT NULL DEFAULT '{}';

-- The words the app showed until now. Care keeps the app's own, which
-- says "1 visit" and "5 visits" rightly in each language, until one is set.
UPDATE "vital_settings" SET "why_en" = 'Horses drink in short bouts of under a minute, several times a day: about {goal} minutes in all. It is a stable-management target, not a scientifically established minimum, as the waterer also affects how long a horse drinks.', "why_ar" = 'تشرب الخيول على دفعات قصيرة، أقل من دقيقة كل مرة وعدة مرات في اليوم: نحو {goal} دقائق في المجموع. وهو هدف لإدارة الإسطبل وليس حدًّا أدنى مثبتًا علميًا، إذ يؤثر نوع المشرب أيضًا في مدة الشرب.', "why_he" = 'סוסים שותים בפרקים קצרים, פחות מדקה בכל פעם וכמה פעמים ביום: כ-{goal} דקות בסך הכול. זהו יעד לניהול האורווה ולא מינימום שהוכח מדעית, כי גם סוג השוקת משפיע על משך השתייה.' WHERE "vital" = 'hydration';
UPDATE "vital_settings" SET "why_en" = 'Stabled horses take 5 to 6 hours a day to eat their forage ration, so {goal} hours is the minimum. Horses with free access to hay eat for about 12 hours, so more is better.', "why_ar" = 'تستغرق خيول الإسطبل من 5 إلى 6 ساعات يوميًا لتأكل حصتها من العلف الخشن، لذا فإن {goal} ساعات هي الحد الأدنى. والخيول التي يتاح لها الدريس بحرية تأكل نحو 12 ساعة، فالأكثر أفضل.', "why_he" = 'סוסי אורווה אוכלים את מנת המספוא שלהם במשך 5 עד 6 שעות ביום, ולכן {goal} שעות הן המינימום. סוסים עם גישה חופשית לחציר אוכלים כ-12 שעות, כך שיותר עדיף.' WHERE "vital" = 'nutrition';
UPDATE "vital_settings" SET "why_en" = 'The goal is to give horses daily freedom to move, graze and socialize, supporting their physical and mental well-being and reducing the risks of prolonged confinement. {goal} hours is a proposed stable-management target, not a scientifically established minimum.', "why_ar" = 'الهدف هو منح الخيول حرية يومية للحركة والرعي والتواصل مع غيرها، بما يدعم صحتها الجسدية والنفسية ويقلل المخاطر المرتبطة بالحبس لفترات طويلة. {goal} ساعات هدف مقترح لإدارة الإسطبل، وليس حدًّا أدنى مثبتًا علميًا.', "why_he" = 'המטרה היא לתת לסוסים חופש יומי לנוע, לרעות ולהתרועע, כדי לתמוך ברווחתם הגופנית והנפשית ולהפחית את הסיכונים שבשהייה ממושכת בתא. {goal} שעות הן יעד מוצע לניהול האורווה, ולא מינימום שהוכח מדעית.' WHERE "vital" = 'activity';
