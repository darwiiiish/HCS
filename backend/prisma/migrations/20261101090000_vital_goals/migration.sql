-- The four vitals' goals become the stable's to set (vital_settings), with
-- the research and guidance behind each (vital_sources), and a horse's own
-- goal for each becomes an override: null follows the stable's.

CREATE TABLE "vital_settings" (
    "vital" "Vital" NOT NULL,
    "target" DECIMAL(6,2) NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT "vital_settings_pkey" PRIMARY KEY ("vital")
);

CREATE TABLE "vital_sources" (
    "id" UUID NOT NULL,
    "vital" "Vital" NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "summary_en" TEXT NOT NULL,
    "summary_ar" TEXT NOT NULL DEFAULT '',
    "summary_he" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vital_sources_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "vital_sources_vital_position_idx" ON "vital_sources"("vital", "position");

-- The goals the app showed until now: 6 minutes of drinking, 5 hours of
-- eating, and the horse form's 4 hours out and 5 care visits.
INSERT INTO "vital_settings" ("vital", "target") VALUES
    ('hydration', 6), ('nutrition', 5), ('activity', 4), ('care', 5);

-- The sources the app listed until now, in its three languages.
INSERT INTO "vital_sources" ("id", "vital", "position", "name", "url", "summary_en", "summary_ar", "summary_he") VALUES
    (gen_random_uuid(), 'activity', 0, 'British Horse Society', 'https://www.bhs.org.uk/horse-care-and-welfare/ownership-loaning/where-to-keep-your-horse/', 'Daily turnout and social contact.', 'الخروج اليومي إلى المرعى والتواصل مع الخيول الأخرى.', 'יציאה יומית למרעה וקשר חברתי.'),
    (gen_random_uuid(), 'activity', 1, 'RSPCA UK', 'https://www.rspca.org.uk/en/adviceandwelfare/pets/horses/environment', 'Daily exercise and access to a paddock.', 'التمرين اليومي وإتاحة الوصول إلى المرعى.', 'פעילות גופנית יומית וגישה למרעה.'),
    (gen_random_uuid(), 'activity', 2, 'RSPCA Australia', 'https://kb.rspca.org.au/categories/sport-entertainment-and-work/recreational-horses/caring-for-your-horse/how-much-should-i-exercise-my-horse', 'Movement supports circulation and helps prevent fluid buildup in the legs.', 'الحركة تدعم الدورة الدموية وتساعد على منع تجمّع السوائل في الأرجل.', 'תנועה תומכת במחזור הדם ועוזרת למנוע הצטברות נוזלים ברגליים.'),
    (gen_random_uuid(), 'activity', 3, 'RSPCA Australia', 'https://kb.rspca.org.au/categories/sport-entertainment-and-work/recreational-horses/caring-for-your-horse/should-i-stable-my-horse', 'Prolonged confinement restricts movement, grazing and social interaction.', 'الحبس الطويل يقيّد الحركة والرعي والتواصل مع الخيول الأخرى.', 'שהייה ממושכת בתא מגבילה תנועה, רעייה ומגע חברתי.'),
    (gen_random_uuid(), 'hydration', 0, 'Giannone et al., 2026 · Veterinary Quarterly', 'https://doi.org/10.1080/01652176.2026.2665442', 'The latest study: an AI camera watched a stabled horse for 24 days. It drank in short bouts, mostly between 4 and 10 pm, and its drinking varied from day to day.', 'أحدث دراسة: راقبت كاميرا بالذكاء الاصطناعي حصانًا في الإسطبل 24 يومًا. شرب على دفعات قصيرة، أغلبها بين 4 و10 مساءً، وتفاوت شربه من يوم لآخر.', 'המחקר העדכני ביותר: מצלמה עם בינה מלאכותית צפתה בסוס אורווה 24 ימים. הוא שתה בפרקים קצרים, בעיקר בין 16:00 ל-22:00, והשתייה השתנתה מיום ליום.'),
    (gen_random_uuid(), 'hydration', 1, 'Nyman & Dahlborn, 2001 · Physiology & Behavior', 'https://pubmed.ncbi.nlm.nih.gov/11399288/', 'Stabled horses drank 16 to 21 times a day, 10 to 52 seconds each.', 'شربت خيول الإسطبل من 16 إلى 21 مرة يوميًا، من 10 إلى 52 ثانية كل مرة.', 'סוסי אורווה שתו 16 עד 21 פעמים ביום, 10 עד 52 שניות בכל פעם.'),
    (gen_random_uuid(), 'hydration', 2, 'Iowa State University Extension', 'https://www.extension.iastate.edu/equine/water-quality-horses', 'A horse spends 5 to 6 minutes a day drinking, over several visits to the water.', 'يقضي الحصان من 5 إلى 6 دقائق يوميًا في الشرب، على عدة زيارات للماء.', 'סוס מבלה 5 עד 6 דקות ביום בשתייה, בכמה ביקורים במים.'),
    (gen_random_uuid(), 'nutrition', 0, 'Ragnarsson, Víkingsdóttir & Stefánsdóttir, 2024 · Animals', 'https://doi.org/10.3390/ani14081211', 'Stabled horses took 5.1 to 6.1 hours a day to eat their forage ration (81 to 96 minutes per kg of dry matter).', 'استغرقت خيول الإسطبل من 5.1 إلى 6.1 ساعات يوميًا لتأكل حصتها من العلف الخشن (81 إلى 96 دقيقة لكل كغ من المادة الجافة).', 'סוסי אורווה אכלו את מנת המספוא שלהם במשך 5.1 עד 6.1 שעות ביום (81 עד 96 דקות לכל ק״ג חומר יבש).'),
    (gen_random_uuid(), 'nutrition', 1, 'Auer, Kelemen, Engl & Jenner, 2021 · Animals', 'https://doi.org/10.3390/ani11030850', 'Review of 24-hour time budgets: stabled horses on restricted rations ate for 10 to 16% of the day (2.4 to 3.8 hours); with free access to hay, up to 64%.', 'مراجعة لتوزيع وقت الخيول على مدار 24 ساعة: أكلت خيول الإسطبل ذات الحصص المقننة 10 إلى 16% من اليوم (2.4 إلى 3.8 ساعات)، ومع إتاحة الدريس بحرية حتى 64%.', 'סקירה של חלוקת הזמן ביממה: סוסי אורווה במנות מוגבלות אכלו 10 עד 16% מהיממה (2.4 עד 3.8 שעות), ועם גישה חופשית לחציר עד 64%.'),
    (gen_random_uuid(), 'nutrition', 2, 'NFACC Equine Code Scientists’ Committee, 2012', 'https://www.nfacc.ca/resources/codes-of-practice/equine/Equine_SCReport_Aug23.pdf', 'Review of the research: stabled horses with free access to hay eat about 12 hours a day (Ralston 1986).', 'مراجعة للأبحاث: تأكل خيول الإسطبل التي يتاح لها الدريس بحرية نحو 12 ساعة يوميًا (Ralston 1986).', 'סקירת המחקר: סוסי אורווה עם גישה חופשית לחציר אוכלים כ-12 שעות ביום (Ralston 1986).');

-- A horse's own goals. Those at the old form's defaults (4 hours, 5 visits)
-- follow the stable's from now on, which start at the same; any other was
-- set for that horse and stays its own.
ALTER TABLE "horses" ADD COLUMN "drinking_goal_min" DECIMAL(5,1),
    ADD COLUMN "eating_goal_h" DECIMAL(4,1),
    ALTER COLUMN "daily_active_goal_h" DROP NOT NULL,
    ALTER COLUMN "daily_active_goal_h" DROP DEFAULT,
    ALTER COLUMN "daily_care_scheduled" DROP NOT NULL,
    ALTER COLUMN "daily_care_scheduled" DROP DEFAULT;

UPDATE "horses" SET "daily_active_goal_h" = NULL WHERE "daily_active_goal_h" = 4;
UPDATE "horses" SET "daily_care_scheduled" = NULL WHERE "daily_care_scheduled" = 5;
