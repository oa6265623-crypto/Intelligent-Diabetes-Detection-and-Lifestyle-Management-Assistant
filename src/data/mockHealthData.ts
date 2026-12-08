import { HealthArticle, DailyTip, MealRecommendation, EmergencyActionFlow } from '../types';

export const MEAL_RECOMMENDATIONS: MealRecommendation[] = [
  // Breakfasts
  {
    id: 'meal_bf_1',
    category: 'breakfast',
    titleEn: 'Egyptian Foul Mudammas with Olive Oil & Baladi Greens',
    titleAr: 'فول مدمس مصري بزيت الزيتون والسلطة البلدي',
    ingredientsEn: ['Slow-simmered Egyptian fava beans', 'Extra virgin olive oil (1 tbsp)', 'Lemon juice & ground cumin', 'Fresh cucumber, tomato & arugula (gargir)', 'Half whole-wheat Egyptian baladi bread'],
    ingredientsAr: ['فول مدمس مصري مسلوق جيداً', 'زيت زيتون بكر (ملعقة طعام)', 'عصير ليمون وكمون مطحون', 'سلطة بلدي (خيار، طماطم، جرجير)', 'نصف رغيف عيش بلدي أسمر'],
    descriptionEn: 'Rich in soluble fiber and plant protein, Egyptian fava beans release glucose slowly into the bloodstream, avoiding post-breakfast spikes.',
    descriptionAr: 'وجبة مصرية غنية بالألياف الذائبة والبروتين النباتي تضمن امتصاصاً بطيئاً للجلوكوز في الدم لمنع الارتفاع المفاجئ.',
    portionReminderEn: 'Stick to 1 cup of fava beans and limit bread to half a whole-grain baladi loaf. Avoid refined vegetable oils.',
    portionReminderAr: 'اكتفِ بطبق متوسط من الفول مع نصف رغيف عيش بلدي أسمر وتجنب السمن المهدرج.',
    alternativesEn: 'Can be swapped with Egyptian Quraish cottage cheese with tomatoes & flaxseed oil, or 2 boiled eggs.',
    alternativesAr: 'يمكن استبداله بجبنة قريش مع طماطم وزيت حار أو زيت زيتون، أو بيضتين مسلوقتين.',
    glycemicIndex: 'low',
    culturalNoteEn: 'An authentic Egyptian staple that provides long-lasting morning satiety without sugar spikes.',
    culturalNoteAr: 'طبق إفطار مصري أصيل يوفر شبعاً ممتداً طوال اليوم بدون رفع مفاجئ لسكر الدم.'
  },
  {
    id: 'meal_bf_2',
    category: 'breakfast',
    titleEn: 'Vegetable Shakshuka with Crumbled Feta',
    titleAr: 'شكشوكة الخضار مع جبنة الفيتا الخفيفة',
    ingredientsEn: ['2 Farm eggs poached in spiced tomato sauce', 'Bell peppers, onions & garlic', 'Cumin, paprika & coriander', 'Low-sodium feta cheese (30g)', 'Side green watercress / rocket salad'],
    ingredientsAr: ['بيضتان مطهوتان في صلصة طماطم متبلة', 'فلفل رومي وبصل وثوم', 'كمون، بابريكا، وكزبرة', 'جبنة فيتا قليلة الملح (30 جم)', 'صحن جرجير وخضار ورقية'],
    descriptionEn: 'Eggs provide high-biological-value protein and healthy lipids with virtually zero carbohydrate load.',
    descriptionAr: 'يوفر البيض بروتيناً عالي القيمة الحيوية ودهوناً نافعة مع نسبة كربوهيدرات شبه معدومة.',
    portionReminderEn: 'Avoid dipping large amounts of white bread; enjoy with a fork and a generous side of fresh greens.',
    portionReminderAr: 'تناولها بالشوكة مع سلطة خضراء غنية وتجنب الإكثار من الخبز الأبيض.',
    alternativesEn: 'Tofu scramble with turmeric and spinach for plant-based preferences.',
    alternativesAr: 'يمكن استبدال البيض بجبن قريش قليل الدسم متبل بزيت الزيتون والخيار.',
    glycemicIndex: 'low',
    culturalNoteEn: 'Celebrated across North Africa and the Levant for morning energy and flavor.',
    culturalNoteAr: 'وجبة صباحية شهيرة في الشرق الأوسط وشمال أفريقيا تجمع بين المذاق الغني والقيمة الغذائية.'
  },
  {
    id: 'meal_bf_3',
    category: 'breakfast',
    titleEn: 'Steel-Cut Oats with Chia Seeds & Cinnamon',
    titleAr: 'شوفان الحبة الكاملة مع بذور الشيا والقرفة',
    ingredientsEn: ['Steel-cut rolled oats (40g dry)', 'Unsweetened almond or low-fat milk', 'Chia seeds (1 tbsp)', 'Ceylon cinnamon powder', 'Handful of raw walnuts (5-6 halves)'],
    ingredientsAr: ['شوفان الحبة الكاملة (40 جم)', 'حليب قليل الدسم أو حليب لوز غير محلى', 'بذور الشيا (ملعقة طعام)', 'قرفة سيلانية مطحونة', 'حفنة من الجوز النيء (عين الجمل)'],
    descriptionEn: 'Beta-glucan fibers in oats delay gastric emptying. Ceylon cinnamon promotes cellular insulin sensitivity.',
    descriptionAr: 'تساعد ألياف البيتا جلوكان في إبطاء الهضم بينما تدعم القرفة حساسية الخلايا للإنسولين.',
    portionReminderEn: 'Do not add honey or maple syrup. Sweeten with natural cinnamon aroma and a small handful of berries.',
    portionReminderAr: 'تجنب إضافة العسل أو السكر، واستمتع بنكهة القرفة الطبيعية وقليل من التوت البري.',
    alternativesEn: 'Greek yogurt parfait with crushed flaxseeds and fresh strawberries.',
    alternativesAr: 'زبادي يوناني طبيعي مع بذور الكتان المطحونة وقليل من الفراولة.',
    glycemicIndex: 'low'
  },

  // Lunches
  {
    id: 'meal_lu_1',
    category: 'lunch',
    titleEn: 'Spiced Grilled Chicken Breast with Quinoa Tabbouleh',
    titleAr: 'صدر دجاج مشوي متبل مع تبولة الكينوا',
    ingredientsEn: ['Skinless chicken breast (150g grilled)', 'Cooked quinoa (1/2 cup)', 'Finely chopped Italian parsley & fresh mint', 'Diced tomatoes & cucumber', 'Lemon-olive oil dressing'],
    ingredientsAr: ['صدر دجاج مشوي منزوع الجلد (150 جم)', 'كينوا مطبوخة (نصف كوب)', 'بقدونس مفروم ناعماً ونعناع طازج', 'مكعبات طماطم وخيار', 'تتبيلة الليمون وزيت الزيتون'],
    descriptionEn: 'Lean poultry delivers sustained amino acids while quinoa provides complete plant protein with low glycemic impact compared to bulgur or white rice.',
    descriptionAr: 'يمنحك الدجاج المشوي بروتيناً صافياً بينما توفر الكينوا أليافاً متكاملة دون رفع حاد لسكر الدم.',
    portionReminderEn: 'Plate method: 1/2 plate fresh greens/tabbouleh, 1/4 plate lean protein, 1/4 plate quinoa.',
    portionReminderAr: 'قاعدة طبق الأكل الصحي: نصف الطبق خضار وتبولة، ربعه بروتين، وربعه كينوا.',
    alternativesEn: 'Grilled salmon fillet or grilled halloumi with chickpea salad.',
    alternativesAr: 'سمك سلمون مشوي أو جبن حلوم مشوي مع سلطة الحمص المسلوق.',
    glycemicIndex: 'low',
    culturalNoteEn: 'An Arab classic refreshed with nutrient-dense quinoa instead of processed grains.',
    culturalNoteAr: 'تطوير صحي حديث للتبولة العربية الكلاسيكية باستبدال البرغل بالكينوا الغنية بالبروتين.'
  },
  {
    id: 'meal_lu_2',
    category: 'lunch',
    titleEn: 'Baked Mediterranean Sea Bass with Tahini & Steamed Greens',
    titleAr: 'سمك قاروص مشوي بالفرن مع صلصة الطحينة والخضار',
    ingredientsEn: ['Fresh sea bass or sea bream fillet (180g)', 'Raw sesame tahini sauce with lemon & garlic', 'Steamed zucchini, broccoli & green beans', 'Roasted cauliflower florets', 'Small portion brown rice (1/3 cup)'],
    ingredientsAr: ['فيليه سمك قاروص أو دنيس طازج (180 جم)', 'صلصة طحينة طبيعية مع الليمون والثوم', 'كوسة وبروكلي وفاصوليا خضراء مطهوة على البخار', 'قرنبيط محمص بالكمون', 'أرز بني (ثلث كوب)'],
    descriptionEn: 'Marine omega-3 fatty acids attenuate systemic inflammation, while raw tahini provides healthy monounsaturated fats.',
    descriptionAr: 'تساعد أحماض أوميغا 3 البحرية في تقليل الالتهابات، وتوفر الطحينة دهوناً أحادية غير مشبعة مفيدة للقلب.',
    portionReminderEn: 'Measure tahini sauce to 1-2 tablespoons; seafood portions can be generous due to zero carbohydrate content.',
    portionReminderAr: 'اضبط كمية الطحينة بملعقة أو ملعقتين كحد أقصى؛ ويمكنك الاستمتاع بحصة كافية من السمك والخضار.',
    alternativesEn: 'Grilled shrimp skewers with lemon garlic and leafy green salad.',
    alternativesAr: 'روبيان (جمبري) مشوي بتتبيلة الليمون والكزبرة مع سلطة خضراء مشكلة.',
    glycemicIndex: 'low'
  },
  {
    id: 'meal_lu_3',
    category: 'lunch',
    titleEn: 'Hearty Brown Lentil & Spinach Stew (Shorbat Adas)',
    titleAr: 'شوربة العدس البني والسبانخ المتبلة بالكمون',
    ingredientsEn: ['Brown whole lentils (simmered with onions & carrots)', 'Baby spinach leaves folded in at the end', 'Crushed cumin, garlic & fresh turmeric', 'Side crisp radish, rocca & green onions', 'Sprinkle of toasted pumpkin seeds'],
    ingredientsAr: ['عدس بني كامل الحبة مطهو مع البصل والجزر', 'أوراق سبانخ طازجة تضاف في النهاية', 'كمون، ثوم، وكركم طازج', 'فجل أحمر، جرجير، وبصل أخضر', 'بذور قرع محمصة للتزيين'],
    descriptionEn: 'Whole brown lentils boast high resistant starch and prebiotic fiber that nourish the gut microbiome and modulate glucose absorption.',
    descriptionAr: 'يتميز العدس البني باحتوائه على النشا المقاوم والألياف الحيوية التي تحسن صحة الأمعاء وتعدل امتصاص السكر.',
    portionReminderEn: 'Serve in a medium bowl; avoid serving with fried croutons. Garnish with toasted seeds instead.',
    portionReminderAr: 'تناول وعاءً متوسطاً وتجنب الخبز المقلي؛ استبدله ببذور القرع المحمصة أو الخضار الورقية المقرمشة.',
    alternativesEn: 'Lebanese okra stew (Bamia) with tender lean beef cubes and tomato coriander sauce.',
    alternativesAr: 'إيدام بامية باللحم الهبر قليل الدهن مع كزبرة وثوم بدون أرز أبيض.',
    glycemicIndex: 'low',
    culturalNoteEn: 'Beloved winter comfort food across the Arab world, providing warm, sustained sustenance.',
    culturalNoteAr: 'وجبة تراثية دافئة ومغذية في بلاد الشام ومصر والخليج تدعم استقرار الطاقة لساعات.'
  },

  // Dinners
  {
    id: 'meal_di_1',
    category: 'dinner',
    titleEn: 'Greek-Style Herbed Salad with Low-Fat Grilled Halloumi',
    titleAr: 'سلطة يونانية بالخضار مع جبن حلوم مشوي قليل الدسم',
    ingredientsEn: ['Cucumber, bell peppers, Kalamata olives & capers', 'Grilled low-fat halloumi or goat cheese (60g)', 'Oregano, apple cider vinegar & cold-pressed olive oil', 'Sliced purple onions & parsley'],
    ingredientsAr: ['خيار، فلفل رومي ملون، زيتون كالاماتا', 'جبن حلوم قليل الدسم مشوي (60 جم)', 'زعتر بري، خل تفاح، وزيت زيتون بكر', 'شرائح بصل أحمر وبقدونس'],
    descriptionEn: 'Light evening meal packed with water, electrolytes, and antioxidants that prevent late-night glucose spikes while supporting sleep quality.',
    descriptionAr: 'وجبة عشاء خفيفة مليئة بالمعادن ومضادات الأكسدة تحمي من ارتفاع السكر الليلي وتدعم جودة النوم.',
    portionReminderEn: 'Keep cheese portions moderate to control sodium intake; load up on cucumbers and greens freely.',
    portionReminderAr: 'اعتدل في كمية الجبن لضبط الصوديوم، وتناول الخيار والخضروات الورقية بحرية.',
    alternativesEn: 'Tuna flakes packed in spring water with lemon-avocado salad.',
    alternativesAr: 'تونا مصفاة من الزيت مع سلطة خضراء غنية بالليمون والأفوكادو.',
    glycemicIndex: 'low'
  },
  {
    id: 'meal_di_2',
    category: 'dinner',
    titleEn: 'Herb-Roasted Salmon with Asparagus Spears',
    titleAr: 'سلمون مشوي بالأعشاب مع أعواد الهليون',
    ingredientsEn: ['Atlantic salmon fillet (150g baked with dill & lemon)', 'Steamed or roasted green asparagus spears', 'Cherry tomatoes blistered with garlic', 'Drizzle of extra virgin olive oil'],
    ingredientsAr: ['فيليه سلمون بالفرن مع الشبت والليمون (150 جم)', 'أعواد هليون مشوية أو مسلوقة خفيفاً', 'طماطم كرزية مشوية مع الثوم', 'رشة خفيفة من زيت الزيتون البكر'],
    descriptionEn: 'Rich in EPA/DHA omega-3 fatty acids and vitamin D. Zero carbohydrates for optimal overnight glycemic baseline.',
    descriptionAr: 'غني بأحماض أوميغا 3 وفيتامين د المفيد للأيض. خالٍ من الكربوهيدرات لتحقيق استقرار مثالي أثناء النوم.',
    portionReminderEn: 'Perfect evening portion. Avoid pairing with refined breads or sugary marinades.',
    portionReminderAr: 'حصة مثالية للعشاء. تجنب الصلصات الجاهزة المحتوية على السكر.',
    alternativesEn: 'Grilled turkey breast cutlets with sautéed garlic mushrooms.',
    alternativesAr: 'شرائح صدر ديك رومي مشوي مع فطر سوتيه بالثوم والبقدونس.',
    glycemicIndex: 'low'
  },
  {
    id: 'meal_di_3',
    category: 'dinner',
    titleEn: 'Zucchini Noodle Bowl with Turkey Meatballs',
    titleAr: 'مكرونة الكوسة (زودلز) مع كرات الديك الرومي بصلصة الريحان',
    ingredientsEn: ['Spiralized fresh zucchini ribbons', 'Lean ground turkey meatballs with herbs & garlic', 'Homemade tomato basil passata (no added sugar)', 'Tablespoon of grated Parmesan cheese'],
    ingredientsAr: ['شرائح كوسة طازجة مبشورة كالمكرونة', 'كرات لحم ديك رومي مفروم قليل الدهن بالأعشاب', 'صلصة طماطم طبيعية بالريحان بدون سكر', 'ملعقة طعام من جبن البارميزان'],
    descriptionEn: 'Replaces refined pasta flour with fiber-rich zucchini, slashing carbohydrate load while maintaining satisfying volume.',
    descriptionAr: 'بديل رائع للمكرونة التقليدية يقلل الكربوهيدرات بنسبة 90% مع الحفاظ على القيمة الغذائية والشبع.',
    portionReminderEn: 'Cook zucchini lightly (2-3 minutes) so it retains crunch and dietary micronutrients.',
    portionReminderAr: 'اطهِ الكوسة لمدة دقيقتين فقط لتحافظ على قوامها المقرمش وأليافها.',
    alternativesEn: 'Lentil soup with shredded chicken breast and lemon.',
    alternativesAr: 'حساء خضار مشكل مع قطع صدر دجاج مسلوق وعصير ليمون.',
    glycemicIndex: 'low'
  }
];

export const EMERGENCY_FLOWS: EmergencyActionFlow[] = [
  {
    id: 'flow_hypo',
    condition: 'severe_low',
    titleEn: 'Acute Hypoglycemia Protocol (Blood Glucose < 70 mg/dL)',
    titleAr: 'بروتوكول التعامل الطارئ مع هبوط السكر الحاد (< 70 ملغ/دسل)',
    symptomsEn: [
      'Cold trembling, sudden sweating, and paleness',
      'Rapid pounding heartbeat (palpitations)',
      'Dizziness, blurred vision, or intense sudden hunger',
      'Irritability, tingling lips, confusion, or difficulty speaking'
    ],
    symptomsAr: [
      'رجفة وبرودة في الأطراف، تعرق مفاجئ وشحوب في الوجه',
      'تسارع نبضات القلب وخفقان ملحوظ',
      'دوخة، زغللة في الرؤية، أو جوع مفاجئ شديد',
      'ارتباك، تلعثم في الكلام، أو تنميل حول الشفتين'
    ],
    immediateStepsEn: [
      'Apply the "Rule of 15": Consume exactly 15 grams of fast-acting simple carbohydrates immediately (ONLY IF AWAKE & ABLE TO SWALLOW SAFELY):',
      '• Half a cup (120 ml) of pure fruit juice or regular non-diet soda, OR',
      '• 3 to 4 glucose tablets or 1 tablespoon of sugar/honey dissolved in water.',
      'Sit down and rest completely. Do not drive or walk around.',
      'Re-check blood glucose after 15 minutes.',
      'If glucose is still under 70 mg/dL, repeat the 15 grams of fast carbohydrates.',
      'Once glucose rises above 70 mg/dL, eat a small snack with complex carbs and protein (e.g. half a slice of whole-grain bread with cheese) to stabilize.'
    ],
    immediateStepsAr: [
      'تطبيق "قاعدة الـ 15": تناول 15 جراماً من الكربوهيدرات سريعة الامتصاص فوراً (فقط إذا كان الشخص واعياً وقادراً على البلع):',
      '• نصف كوب (120 مل) عصير فواكه طبيعي أو مشروب غازي عادي (غير دايت)، أو',
      '• 3 إلى 4 أقراص جلوكوز، أو ملعقة طعام من السكر أو العسل مذابة في ماء.',
      'اجلس واسترح تماماً وتجنب قيادة السيارة أو المشي.',
      'أعد قياس سكر الدم بعد 15 دقيقة.',
      'إذا كان السكر لا يزال أقل من 70 ملغ/دسل، كرر تناول 15 جراماً أخرى.',
      'بعد ارتفاع السكر فوق 70 ملغ/دسل، تناول وجبة خفيفة تحتوي على نشويات معقدة وبروتين (مثل شريحة خبز مع جبن) لتثبيت المستوى.'
    ],
    warningsEn: [
      'DO NOT give chocolate, cake, or high-fat sweets for initial rescue — the fat delays sugar absorption.',
      'NEVER attempt to force liquids, food, or hands into the mouth of a person who is drowsy, confused, convulsing, or unconscious (choking hazard).'
    ],
    warningsAr: [
      'لا تعطِ شوكولاتة أو أطعمة دهنية في الإسعاف الأولي لأن الدهون تؤخر امتصاص السكر في الدم.',
      'تحذير حاسم: لا تضع أي طعام أو شراب أو ماء في فم شخص فاقد للوعي أو غير قادر على البلع لتجنب الاختناق وانسداد مجرى التنفس.'
    ],
    whenToCallAmbulanceEn: 'CALL EGYPT AMBULANCE (123) OR CRITICAL CARE (137) IMMEDIATELY if the person loses consciousness, suffers a seizure, cannot swallow, or if glucose remains under 54 mg/dL after 2 rounds of fast carbs.',
    whenToCallAmbulanceAr: 'اتصل بالإسعاف المصري (123) أو الرعاية الحرجة والطوارئ (137) فوراً إذا فقد المريض الوعي، أو أصيب بتشنج، أو عجز عن البلع، أو ظل السكر أقل من 54 ملغ/دسل رغم تكرار العلاج.',
    configuredEmergencyNumber: '123 (الإسعاف المصري)'
  },
  {
    id: 'flow_hyper',
    condition: 'severe_high',
    titleEn: 'Severe Hyperglycemia Protocol (Blood Glucose > 250 mg/dL)',
    titleAr: 'بروتوكول التعامل مع الارتفاع الحاد في سكر الدم (> 250 ملغ/دسل)',
    symptomsEn: [
      'Extreme thirst and very dry mouth',
      'Frequent, heavy urination and dehydration',
      'Deep, rapid breathing or fruity (acetone) breath odor',
      'Nausea, persistent vomiting, abdominal pain, or confusion'
    ],
    symptomsAr: [
      'عطش شديد وجفاف واضح في الفم واللسان',
      'تبول متكرر وبكميات كبيرة مع إعياء وجفاف',
      'تنفس سريع وعميق أو رائحة أسيتون (رائحة الفواكه) في النفس',
      'غثيان، قيء مستمر، آلام في البطن، أو دوخة وتشوش ذهني'
    ],
    immediateStepsEn: [
      'Drink plenty of plain water to help your kidneys flush excess glucose and prevent hypovolemic dehydration.',
      'Rest in a cool, quiet room. DO NOT engage in heavy aerobic or strength exercise when glucose is over 250 mg/dL (exercise can paradoxically spike ketones).',
      'Check blood or urine for ketones if testing supplies are available.',
      'Review your prescribed medical regimen with your physician. DO NOT guess or take random unverified insulin doses without clinical orders.',
      'Re-test glucose every 1-2 hours to track the trend.'
    ],
    immediateStepsAr: [
      'اشرب كميات وافرة من الماء النقي لمساعدة الكلى على التخلص من السكر الزائد وحماية الجسم من الجفاف.',
      'استرح في مكان هادئ ومعتدل. تجنب ممارسة أي رياضة شاقة عندما يكون السكر فوق 250 ملغ/دسل (الرياضة قد تزيد من تراكم الكيتونات الخطيرة).',
      'افحص الكيتونات في الدم أو البول إذا توفرت لديك أشرطة الفحص.',
      'راجع تعليمات طبيبك المعالج المعتمدة؛ لا تجتهد بتناول جرعات إنسولين عشوائية دون خطة طبية محددة مسبقاً.',
      'أعد قياس السكر كل ساعة إلى ساعتين لمتابعة الانخفاض.'
    ],
    warningsEn: [
      'Avoid sugary fruit juices, sports drinks, or sweetened tea.',
      'Diabetic Ketoacidosis (DKA) and Hyperosmolar Hyperglycemic State (HHS) are life-threatening medical emergencies.'
    ],
    warningsAr: [
      'تجنب تماماً العصائر المحلاة، المشروبات الغازية، أو الشاي المحلى بالسكر.',
      'الحماض الكيتوني السكري (DKA) ومتلازمة فرط الأسمولية هما حالتان طبيتان مهددتان للحياة تستدعيان النقل الفوري للمستشفى.'
    ],
    whenToCallAmbulanceEn: 'CALL EGYPT AMBULANCE (123) OR CRITICAL CARE (137) IMMEDIATELY if there is persistent vomiting, inability to keep fluids down, fruity breath odor, disorientation, or breathing difficulty.',
    whenToCallAmbulanceAr: 'اتصل بالإسعاف المصري (123) أو الطوارئ والرعاية الحرجة (137) فوراً إذا كان هناك قيء مستمر لا يتوقف، أو عجز عن شرب السوائل، أو رائحة أسيتون في النفس، أو تشوش في الإدراك وصعوبة في التنفس.',
    configuredEmergencyNumber: '123 (الإسعاف المصري)'
  }
];

export const HEALTH_ARTICLES: HealthArticle[] = [
  {
    id: 'art_1',
    titleEn: 'Demystifying Blood Glucose: Fasting vs Post-Prandial Patterns',
    titleAr: 'فهم قراءات سكر الدم: الفرق بين قراءة الصيام وبعد الوجبات',
    category: 'glucose',
    categoryLabelEn: 'Glucose Monitoring',
    categoryLabelAr: 'مراقبة سكر الدم',
    summaryEn: 'Learn how fasting blood sugar reflects hepatic glucose production, while post-meal readings measure pancreatic beta-cell insulin secretory capacity and peripheral clearance.',
    summaryAr: 'تعرف على دلالة سكر الصيام في قياس نشاط الكبد، وكيف تعكس قراءات ما بعد الوجبات كفاءة إفراز الإنسولين من البنكرياس.',
    contentEn: `### Understanding Your Metabolic Indicators

Blood glucose concentration is tightly regulated by a feedback mechanism between the liver, pancreas, and peripheral skeletal muscle.

#### 1. Fasting Glucose (FPG)
- **Standard Clinical Range:** 70–99 mg/dL (3.9–5.5 mmol/L).
- **Impaired Fasting Glycemia (Pre-diabetes):** 100–125 mg/dL (5.6–6.9 mmol/L).
- **Provisional Diabetes Threshold:** ≥ 126 mg/dL (≥ 7.0 mmol/L) on two separate occasions.
Fasting glucose measures your baseline glucose levels after at least 8 hours without caloric intake. It is primarily driven by nocturnal hepatic gluconeogenesis (glucose output from the liver).

#### 2. Post-Prandial Glucose (2 Hours After Meal)
- **Standard Healthy Target:** < 140 mg/dL (< 7.8 mmol/L).
- **Elevated Target:** 140–199 mg/dL (7.8–11.0 mmol/L).
- **Diabetes Threshold:** ≥ 200 mg/dL (≥ 11.1 mmol/L).
Post-prandial levels demonstrate how effectively your pancreas releases first-phase and second-phase insulin to handle the carbohydrate load of a meal.

#### Best Practices for Self-Monitoring
- Wash and dry hands thoroughly before testing; residual sugar on skin can artificially elevate meter readings.
- Calibrate the timing: start the 2-hour clock from the first bite of the meal, not when you finish eating.
- Log context such as sleep, illness, and exercise alongside your numbers.`,
    contentAr: `### فهم مؤشراتك الأيضية

يتم تنظيم تركيز الجلوكوز في الدم بدقة متناهية عبر توازن بيولوجي بين الكبد، والبنكرياس، والعضلات الهيكلية.

#### 1. سكر الدم الصائم (FPG)
- **المستوى الطبيعي السريري:** 70 - 99 ملغ/دسل (3.9 - 5.5 مليمول/لتر).
- **مرحلة ما قبل السكري (اضطراب سكر الصيام):** 100 - 125 ملغ/دسل (5.6 - 6.9 مليمول/لتر).
- **مؤشر الإصابة بالسكري:** 126 ملغ/دسل أو أكثر في فحصين منفصلين.
يقيس سكر الصيام مستوى الجلوكوز الأساسي بعد انقطاع عن الطعام لمدة لا تقل عن 8 ساعات، ويعكس بشكل رئيسي إنتاج الكبد للجلوكوز أثناء النوم.

#### 2. سكر الدم بعد الوجبة بساعتين (Post-Prandial)
- **المستوى الطبيعي المستهدف:** أقل من 140 ملغ/دسل.
- **مرحلة ما قبل السكري:** 140 - 199 ملغ/دسل.
- **مؤشر الإصابة بالسكري:** 200 ملغ/دسل أو أكثر.
توضح هذه القراءة مدى كفاءة البنكرياس في إفراز الإنسولين للتعامل مع النشويات، وسرعة العضلات في امتصاص الجلوكوز.

#### نصائح لقياس دقيق:
- اغسل يديك وجففهما جيداً قبل وخز الإصبع؛ فبقايا السكر على الجلد قد تعطي قراءات خاطئة مرتفعة.
- ابدأ احتساب الساعتين من أول لقمة في الوجبة وليس بعد الانتهاء منها.
- سجّل الظروف المصاحبة كالتوتر أو قلة النوم بجانب القراءة.`,
    author: 'American Diabetes Association (ADA) Clinical Guidelines Panel',
    sourceAttribution: 'ADA Standards of Care in Diabetes, Diabetes Care 2024;47(Suppl. 1):S1–S343',
    readTimeMinutes: 5,
    publishedStatus: 'published',
    createdAt: '2026-01-15T09:00:00Z',
    updatedAt: '2026-03-01T10:00:00Z'
  },
  {
    id: 'art_2',
    titleEn: 'Glycemic Index & Fiber: Building Balanced Mediterranean Meals',
    titleAr: 'المؤشر الجلايسيمي والألياف: بناء وجبات متوسطية متوازنة',
    category: 'nutrition',
    categoryLabelEn: 'Balanced Nutrition',
    categoryLabelAr: 'التغذية المتوازنة',
    summaryEn: 'Explore how combining low-GI carbohydrates with healthy monounsaturated fats (like olive oil) and dietary fiber stabilizes post-prandial glucose curves.',
    summaryAr: 'استكشف كيف يساعد دمج الكربوهيدرات منخفضة المؤشر الجلايسيمي مع الدهون الأحادية النافعة (كزيت الزيتون) والألياف في كبح ارتفاع السكر.',
    contentEn: `### The Science of the Glycemic Curve

Not all carbohydrates affect your bloodstream equally. Carbohydrate quality and structure dictate glycemic response.

#### What is the Glycemic Index (GI)?
- **Low GI (≤ 55):** Legumes (lentils, chickpeas, fava beans), non-starchy vegetables, berries, steel-cut oats.
- **Medium GI (56–69):** Whole grain wheat bread, brown rice, sweet potato.
- **High GI (≥ 70):** White bread, jasmine white rice, potato chips, sweetened pastries, sodas.

#### The Power of Viscous Soluble Fiber
When you consume soluble fibers (found in beans, oats, flaxseed, and psyllium), they form a viscous gel in your gastrointestinal tract. This gel delays carbohydrate absorption and stimulates glucagon-like peptide 1 (GLP-1), enhancing satiety and slowing insulin demand.

#### Practical Arabic / Mediterranean Plate Strategy:
1. **Half your plate:** Leafy greens, cucumbers, tomatoes, radishes, parsley (Tabbouleh without excess bulgur).
2. **Quarter plate:** Lean protein such as baked fish, chicken breast, or boiled eggs.
3. **Quarter plate:** Complex fiber-dense carbohydrates such as whole lentils, quinoa, or half a whole-grain pita bread.
4. **Healthy Fats:** Dress with 1 tablespoon of extra virgin olive oil or crushed sesame tahini.`,
    contentAr: `### علم المنحنى الجلايسيمي

ليست كل الكربوهيدرات متساوية في تأثيرها على مجرى الدم؛ إذ تحدد بنية النشويات وسرعة هضمها شكل المنحنى السكري.

#### ما هو المؤشر الجلايسيمي (GI)؟
- **منخفض (55 أو أقل):** البقوليات (العدس، الفول، الحمص)، الخضار غير النشوية، الشوفان الكامل، والتوت.
- **متوسط (56 - 69):** خبز القمح الكامل، الأرز البني، والبطاطا الحلوة.
- **مرتفع (70 فما فوق):** الخبز الأبيض، الأرز الأبيض، رقائق البطاطس، والمشروبات الغازية والحلويات.

#### سحر الألياف الذائبة:
عند تناول الألياف الذائبة، تتشكل مادة هلامية تبطئ امتصاص السكريات في الأمعاء الدقيقة، مما يحفز هرمونات الشبع الطبيعية ويمنع هبوط السكر المفاجئ بعد الوجبة.

#### طريقة الصحن الصحي المتوازن:
1. **نصف الصحن:** خضروات ورقية، سلطة خضراء، خيار، طماطم، وتبولة.
2. **ربع الصحن:** بروتين صافٍ كالدجاج المشوي أو السمك أو البيض المسلوق.
3. **ربع الصحن:** نشويات معقدة كالفول أو العدس أو قطعة خبز بر كامل الحبة.
4. **الدهون الصحية:** ملعقة من زيت الزيتون البكر أو الطحينة الطبيعية.`,
    author: 'Harvard T.H. Chan School of Public Health Nutrition Source',
    sourceAttribution: 'Harvard Medical School & The Nutrition Source: Glycemic Index and Glycemic Load, 2023',
    readTimeMinutes: 6,
    publishedStatus: 'published',
    createdAt: '2026-02-10T11:00:00Z',
    updatedAt: '2026-03-05T14:30:00Z'
  },
  {
    id: 'art_3',
    titleEn: 'Physical Activity: The Non-Insulin Glucose Clearance Pathway',
    titleAr: 'النشاط البدني: المسار الطبيعي لخفض السكر بدون إجهاد البنكرياس',
    category: 'activity',
    categoryLabelEn: 'Physical Activity',
    categoryLabelAr: 'النشاط البدني',
    summaryEn: 'Discover how skeletal muscle contraction activates GLUT4 glucose transporters independently of insulin, offering immediate glucose-lowering benefits.',
    summaryAr: 'اكتشف كيف تحفز انقباضات العضلات ناقلات الجلوكوز GLUT4 مباشرة لامتصاص السكر دون الحاجة لإفراز إضافي للإنسولين.',
    contentEn: `### How Exercise Lowers Blood Sugar at the Cellular Level

During resting state, glucose requires insulin binding to its cell-surface receptor to signal GLUT4 transport vesicles to migrate to the membrane.

However, muscle contraction during aerobic exercise or resistance training triggers AMP-activated protein kinase (AMPK). This translocation of GLUT4 happens entirely **independently of insulin**, rapidly pulling glucose directly out of the circulation.

#### Recommended Weekly Targets
- **150 Minutes of Moderate Aerobic Activity:** Brisk walking, swimming, cycling, or active gardening spread over at least 3-4 days.
- **2 to 3 Resistance Sessions:** Bodyweight squats, resistance bands, or light dumbbells to preserve muscle mass.
- **The Post-Meal "15-Minute Stroll":** Walking for just 10–15 minutes starting 30 minutes after lunch or dinner blunts the glucose peak by up to 30%.`,
    contentAr: `### كيف تخفض الرياضة سكر الدم خلوياً؟

في حالة الراحة، يحتاج الجلوكوز إلى ارتباط الإنسولين بمستقبلاته الخلوية لفتح بوابات الخلايا.

لكن عند ممارسة المشي أو التمارين، تؤدي انقباضات العضلات إلى تحفيز بروتينات خلوية خاصة (AMPK) تنقل بوابات الجلوكوز (GLUT4) إلى جدار الخلية **دون الحاجة للإنسولين**، مما يسحب السكر فوراً من الدم إلى داخل العضلات لتوليد الطاقة.

#### الأهداف الأسبوعية الموصى بها:
- **150 دقيقة من النشاط الهوائي المعتدل:** كالمشي السريع أو ركوب الدراجة مقسمة على مدار الأسبوع.
- **تمارين المقاومة (يومان إلى ثلاثة):** للحفاظ على الكتلة العضلية التي تمثل المستودع الأساسي لحرق السكر.
- **مشي الـ 15 دقيقة بعد الأكل:** المشي الخفيف بعد الوجبة بنصف ساعة يخفف من قمة ارتفاع السكر بنسبة تصل إلى 30%.`,
    author: 'American College of Sports Medicine (ACSM)',
    sourceAttribution: 'ACSM Exercise and Type 2 Diabetes Guidelines, Med Sci Sports Exerc. 2022;54(2):353-368',
    readTimeMinutes: 4,
    publishedStatus: 'published',
    createdAt: '2026-02-18T08:30:00Z',
    updatedAt: '2026-03-10T12:00:00Z'
  },
  {
    id: 'art_4',
    titleEn: 'Sleep Quality, Cortisol, and Nocturnal Glucose Fluctuation',
    titleAr: 'جودة النوم، هرمون الكورتيزول، وتذبذب سكر الدم الليلي',
    category: 'stress_sleep',
    categoryLabelEn: 'Sleep & Stress',
    categoryLabelAr: 'النوم والتوتر',
    summaryEn: 'Understand the biological connection between chronic sleep restriction, elevated morning cortisol, and the Dawn Phenomenon.',
    summaryAr: 'افهم الرابط الحيوي بين الحرمان المزمن من النوم، وارتفاع هرمون الكورتيزول الصباحي، وظاهرة الفجر.',
    contentEn: `### The Neuro-Endocrine Axis of Glucose

Sleep is an active metabolic restorative process. Restricting sleep to less than 6 hours per night has been clinically demonstrated to reduce peripheral insulin sensitivity by up to 25% after only a few days.

#### Why Lack of Sleep Elevates Glucose:
1. **Elevated Evening Cortisol:** Cortisol triggers liver glycogen breakdown into glucose while blunting insulin action.
2. **Elevated Sympathetic Tone:** Increases free fatty acids in blood, competing with glucose for cellular uptake.
3. **Disrupted Hunger Hormones:** Increases ghrelin (hunger) and reduces leptin (fullness), leading to cravings for high-glycemic carbohydrates.

#### The "Dawn Phenomenon":
Between 4:00 AM and 8:00 AM, the human body naturally pulses growth hormone and cortisol to prepare for awakening. In individuals with insulin resistance, this physiological surge results in elevated fasting blood glucose even when no food was eaten overnight.`,
    contentAr: `### المحور العصبي الهرموني لسكر الدم

النوم ليس مجرد راحة، بل هو عملية أيضية حيوية لإصلاح الخلايا. أثبتت الدراسات السريرية أن النوم لأقل من 6 ساعات يقلل حساسية الخلايا للإنسولين بنسبة تصل إلى 25%.

#### لماذا يرفع السهر وقلة النوم سكر الدم؟
1. **ارتفاع هرمون الكورتيزول:** يحفز الكورتيزول الكبد على إطلاق مخزون الجلوكوز ويعيق عمل الإنسولين.
2. **زيادة التوتر العصبي:** يؤدي لرفع الأحماض الدهنية الحرة التي تعرقل امتصاص السكر.
3. **اضطراب هرمونات الشهية:** يزيد هرمون الجريلين (المحفز للجوع) مما يدفع للرغبة في السكريات والنشويات.

#### ظاهرة الفجر (Dawn Phenomenon):
بين الساعة 4 و 8 صباحاً، يفرز الجسم هرمونات النمو والكورتيزول للاستعداد للاستيقاظ، مما يفسر ارتفاع سكر الصيام لدى البعض رغم عدم تناول الطعام طوال الليل.`,
    author: 'National Sleep Foundation & Endocrine Society',
    sourceAttribution: 'Sleep Medicine Reviews & J Clin Endocrinol Metab 2023;108(4):812–824',
    readTimeMinutes: 5,
    publishedStatus: 'published',
    createdAt: '2026-03-01T15:00:00Z',
    updatedAt: '2026-03-12T09:15:00Z'
  }
];

export const DAILY_TIPS: DailyTip[] = [
  {
    id: 'tip_1',
    contentEn: 'Pair your complex carbohydrates with a splash of apple cider vinegar or lemon juice. Mild organic acids delay gastric emptying, slowing post-meal glucose spikes.',
    contentAr: 'أضف عصارة ليمون طازجة أو قليلاً من خل التفاح إلى سلطتك؛ إذ تساعد الأحماض العضوية في إبطاء إفراغ المعدة وتخفيف ارتفاع السكر بعد الوجبة.',
    category: 'Nutrition',
    activeStatus: true,
    createdAt: '2026-03-01T00:00:00Z'
  },
  {
    id: 'tip_2',
    contentEn: 'A light 10-minute walk right after your main meal pulls glucose directly into leg muscles via GLUT4 channels without demanding extra insulin from your pancreas.',
    contentAr: 'المشي الخفيف لمدة 10 دقائق بعد الوجبة الرئيسية يسحب السكر مباشرة إلى عضلات الساقين دون إجهاد البنكرياس بإفراز إنسولين إضافي.',
    category: 'Activity',
    activeStatus: true,
    createdAt: '2026-03-02T00:00:00Z'
  },
  {
    id: 'tip_3',
    contentEn: 'Aim for 7 to 8 hours of uninterrupted sleep. Just two nights of partial sleep deprivation can reduce cellular insulin sensitivity by 20–25%.',
    contentAr: 'احرص على النوم المنتظم لمدة 7 إلى 8 ساعات؛ فحرمان الجسم من النوم ليلتين متتاليتين يقلل حساسية الخلايا للإنسولين بنحو 20-25%.',
    category: 'Sleep',
    activeStatus: true,
    createdAt: '2026-03-03T00:00:00Z'
  },
  {
    id: 'tip_4',
    contentEn: 'Drink a glass of water before each meal. Adequate hydration supports renal filtration of excess glucose and keeps electrolytes in balance.',
    contentAr: 'اشرب كوباً من الماء قبل كل وجبة؛ فالترطيب الجيد يدعم الكلى في تصفية الجلوكوز الزائد ويحافظ على توازن السوائل في الجسم.',
    category: 'Hydration',
    activeStatus: true,
    createdAt: '2026-03-04T00:00:00Z'
  }
];
