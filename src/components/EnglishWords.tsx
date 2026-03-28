import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, ChevronDown, ChevronUp, CheckCircle2, Circle, GraduationCap, Lock, Trophy, X, BarChart3, Volume2, Download } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { useFinance } from "@/contexts/FinanceContext";
import { useMemo, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csvExport";

interface Word {
  en: string;
  transcription: string;
  ru: string;
  level: number;
}

const WORD_BANK: Word[] = [
  // Level 1 - Basics
  { en: "yes", transcription: "[йес]", ru: "да", level: 1 },
  { en: "no", transcription: "[ноу]", ru: "нет", level: 1 },
  { en: "hello", transcription: "[хэˈлоу]", ru: "привет", level: 1 },
  { en: "goodbye", transcription: "[гудˈбай]", ru: "до свидания", level: 1 },
  { en: "thank", transcription: "[сэнк]", ru: "благодарить", level: 1 },
  { en: "please", transcription: "[плиз]", ru: "пожалуйста", level: 1 },
  { en: "sorry", transcription: "[ˈсори]", ru: "извините", level: 1 },
  { en: "good", transcription: "[гуд]", ru: "хороший", level: 1 },
  { en: "bad", transcription: "[бэд]", ru: "плохой", level: 1 },
  { en: "big", transcription: "[биг]", ru: "большой", level: 1 },
  { en: "small", transcription: "[смол]", ru: "маленький", level: 1 },
  { en: "time", transcription: "[тайм]", ru: "время", level: 1 },
  { en: "money", transcription: "[ˈмани]", ru: "деньги", level: 1 },
  { en: "work", transcription: "[уорк]", ru: "работа", level: 1 },
  { en: "help", transcription: "[хэлп]", ru: "помощь", level: 1 },
  { en: "need", transcription: "[нид]", ru: "нужно", level: 1 },
  { en: "want", transcription: "[уонт]", ru: "хотеть", level: 1 },
  { en: "have", transcription: "[хэв]", ru: "иметь", level: 1 },
  { en: "make", transcription: "[мэйк]", ru: "делать", level: 1 },
  { en: "go", transcription: "[гоу]", ru: "идти", level: 1 },
  { en: "come", transcription: "[кам]", ru: "приходить", level: 1 },
  { en: "see", transcription: "[си]", ru: "видеть", level: 1 },
  { en: "know", transcription: "[ноу]", ru: "знать", level: 1 },
  { en: "think", transcription: "[синк]", ru: "думать", level: 1 },
  { en: "take", transcription: "[тэйк]", ru: "брать", level: 1 },
  { en: "give", transcription: "[гив]", ru: "давать", level: 1 },
  { en: "day", transcription: "[дэй]", ru: "день", level: 1 },
  { en: "night", transcription: "[найт]", ru: "ночь", level: 1 },
  { en: "name", transcription: "[нэйм]", ru: "имя", level: 1 },
  { en: "water", transcription: "[ˈуотэр]", ru: "вода", level: 1 },
  { en: "food", transcription: "[фуд]", ru: "еда", level: 1 },
  { en: "home", transcription: "[хоум]", ru: "дом", level: 1 },
  { en: "man", transcription: "[мэн]", ru: "мужчина", level: 1 },
  { en: "woman", transcription: "[ˈвумэн]", ru: "женщина", level: 1 },
  { en: "child", transcription: "[чайлд]", ru: "ребёнок", level: 1 },
  { en: "friend", transcription: "[фрэнд]", ru: "друг", level: 1 },
  { en: "family", transcription: "[ˈфэмэли]", ru: "семья", level: 1 },
  { en: "love", transcription: "[лав]", ru: "любовь", level: 1 },
  { en: "life", transcription: "[лайф]", ru: "жизнь", level: 1 },
  { en: "world", transcription: "[уорлд]", ru: "мир", level: 1 },
  { en: "year", transcription: "[йир]", ru: "год", level: 1 },
  { en: "new", transcription: "[нью]", ru: "новый", level: 1 },
  { en: "old", transcription: "[оулд]", ru: "старый", level: 1 },
  { en: "great", transcription: "[грэйт]", ru: "великий", level: 1 },
  { en: "long", transcription: "[лонг]", ru: "длинный", level: 1 },
  { en: "little", transcription: "[ˈлитл]", ru: "маленький", level: 1 },
  { en: "own", transcription: "[оун]", ru: "собственный", level: 1 },
  { en: "other", transcription: "[ˈазэр]", ru: "другой", level: 1 },
  { en: "right", transcription: "[райт]", ru: "правильный", level: 1 },
  { en: "hand", transcription: "[хэнд]", ru: "рука", level: 1 },
  { en: "eye", transcription: "[ай]", ru: "глаз", level: 1 },
  { en: "head", transcription: "[хэд]", ru: "голова", level: 1 },
  { en: "back", transcription: "[бэк]", ru: "назад", level: 1 },
  { en: "way", transcription: "[уэй]", ru: "путь", level: 1 },
  { en: "place", transcription: "[плэйс]", ru: "место", level: 1 },
  { en: "car", transcription: "[кар]", ru: "машина", level: 1 },
  { en: "people", transcription: "[ˈпипл]", ru: "люди", level: 1 },
  { en: "part", transcription: "[парт]", ru: "часть", level: 1 },
  { en: "house", transcription: "[хаус]", ru: "дом", level: 1 },
  { en: "school", transcription: "[скул]", ru: "школа", level: 1 },
  { en: "country", transcription: "[ˈкантри]", ru: "страна", level: 1 },
  { en: "story", transcription: "[ˈстори]", ru: "история", level: 1 },
  { en: "week", transcription: "[уик]", ru: "неделя", level: 1 },
  { en: "mother", transcription: "[ˈмазэр]", ru: "мать", level: 1 },
  { en: "father", transcription: "[ˈфазэр]", ru: "отец", level: 1 },
  { en: "book", transcription: "[бук]", ru: "книга", level: 1 },
  { en: "door", transcription: "[дор]", ru: "дверь", level: 1 },
  { en: "morning", transcription: "[ˈморнинг]", ru: "утро", level: 1 },
  { en: "city", transcription: "[ˈсити]", ru: "город", level: 1 },
  { en: "room", transcription: "[рум]", ru: "комната", level: 1 },
  { en: "eat", transcription: "[ит]", ru: "есть", level: 1 },
  { en: "run", transcription: "[ран]", ru: "бежать", level: 1 },
  { en: "play", transcription: "[плэй]", ru: "играть", level: 1 },
  { en: "read", transcription: "[рид]", ru: "читать", level: 1 },
  { en: "write", transcription: "[райт]", ru: "писать", level: 1 },
  { en: "talk", transcription: "[ток]", ru: "говорить", level: 1 },
  { en: "listen", transcription: "[ˈлисн]", ru: "слушать", level: 1 },
  { en: "open", transcription: "[ˈоупэн]", ru: "открывать", level: 1 },
  { en: "close", transcription: "[клоуз]", ru: "закрывать", level: 1 },
  { en: "sit", transcription: "[сит]", ru: "сидеть", level: 1 },
  { en: "stand", transcription: "[стэнд]", ru: "стоять", level: 1 },
  { en: "walk", transcription: "[уок]", ru: "ходить", level: 1 },
  { en: "ask", transcription: "[аск]", ru: "спрашивать", level: 1 },
  { en: "try", transcription: "[трай]", ru: "пытаться", level: 1 },
  { en: "feel", transcription: "[фил]", ru: "чувствовать", level: 1 },
  { en: "leave", transcription: "[лив]", ru: "уходить", level: 1 },
  { en: "call", transcription: "[кол]", ru: "звонить", level: 1 },
  { en: "turn", transcription: "[тёрн]", ru: "поворачивать", level: 1 },
  { en: "move", transcription: "[мув]", ru: "двигаться", level: 1 },
  { en: "live", transcription: "[лив]", ru: "жить", level: 1 },
  { en: "begin", transcription: "[биˈгин]", ru: "начинать", level: 1 },
  { en: "show", transcription: "[шоу]", ru: "показывать", level: 1 },
  { en: "hear", transcription: "[хир]", ru: "слышать", level: 1 },
  { en: "stop", transcription: "[стоп]", ru: "остановить", level: 1 },
  { en: "keep", transcription: "[кип]", ru: "хранить", level: 1 },
  { en: "start", transcription: "[старт]", ru: "начать", level: 1 },
  { en: "hold", transcription: "[хоулд]", ru: "держать", level: 1 },
  { en: "put", transcription: "[пут]", ru: "класть", level: 1 },
  { en: "learn", transcription: "[лёрн]", ru: "учить", level: 1 },
  { en: "thank you", transcription: "[сэнк ю]", ru: "спасибо", level: 1 },
  { en: "boy", transcription: "[бой]", ru: "мальчик", level: 1 },
  { en: "girl", transcription: "[гёрл]", ru: "девочка", level: 1 },
  { en: "drink", transcription: "[дринк]", ru: "пить, напиток", level: 1 },
  { en: "bread", transcription: "[брэд]", ru: "хлеб", level: 1 },
  { en: "milk", transcription: "[милк]", ru: "молоко", level: 1 },
  { en: "coffee", transcription: "[коффи]", ru: "кофе", level: 1 },
  { en: "tea", transcription: "[ти]", ru: "чай", level: 1 },
  { en: "afternoon", transcription: "[афтернун]", ru: "после обеда", level: 1 },
  { en: "evening", transcription: "[ивнинг]", ru: "вечер", level: 1 },
  { en: "today", transcription: "[тудей]", ru: "сегодня", level: 1 },
  { en: "tomorrow", transcription: "[туморроу]", ru: "завтра", level: 1 },
  { en: "yesterday", transcription: "[йестердей]", ru: "вчера", level: 1 },
  { en: "month", transcription: "[мунс]", ru: "месяц", level: 1 },
  { en: "shop", transcription: "[шоп]", ru: "магазин", level: 1 },
  { en: "buy", transcription: "[бай]", ru: "покупать", level: 1 },
  { en: "sell", transcription: "[сэл]", ru: "продавать", level: 1 },
  { en: "hot", transcription: "[хот]", ru: "горячий", level: 1 },
  { en: "cold", transcription: "[коулд]", ru: "холодный", level: 1 },
  { en: "beautiful", transcription: "[бьютифул]", ru: "красивый", level: 1 },
  { en: "ugly", transcription: "[агли]", ru: "уродливый", level: 1 },
  { en: "sad", transcription: "[сэд]", ru: "грустный", level: 1 },
  { en: "angry", transcription: "[энгри]", ru: "сердитый", level: 1 },
  { en: "tired", transcription: "[тайрд]", ru: "уставший", level: 1 },
  { en: "hungry", transcription: "[хангри]", ru: "голодный", level: 1 },
  { en: "thirsty", transcription: "[серсти]", ru: "испытывающий жажду", level: 1 },
  { en: "sick", transcription: "[сик]", ru: "больной", level: 1 },
  { en: "well", transcription: "[уэл]", ru: "хорошо, здоров", level: 1 },
  { en: "alive", transcription: "[элайв]", ru: "живой", level: 1 },
  { en: "dead", transcription: "[дэд]", ru: "мертвый", level: 1 },
  { en: "difficult", transcription: "[дификёлт]", ru: "трудный", level: 1 },
  { en: "like", transcription: "[лайк]", ru: "нравиться", level: 1 },
  { en: "hate", transcription: "[хэйт]", ru: "ненавидеть", level: 1 },
  { en: "understand", transcription: "[андерстэнд]", ru: "понимать", level: 1 },
  { en: "speak", transcription: "[спик]", ru: "говорить", level: 1 },
  { en: "sing", transcription: "[синг]", ru: "петь", level: 1 },
  { en: "dance", transcription: "[данс]", ru: "танцевать", level: 1 },
  { en: "do", transcription: "[ду]", ru: "делать", level: 1 },
  { en: "get", transcription: "[гет]", ru: "получать", level: 1 },
  { en: "find", transcription: "[файнд]", ru: "находить", level: 1 },
  { en: "lose", transcription: "[луз]", ru: "терять", level: 1 },
  { en: "die", transcription: "[дай]", ru: "умирать", level: 1 },
  { en: "end", transcription: "[энд]", ru: "заканчивать", level: 1 },
  { en: "wait", transcription: "[уэйт]", ru: "ждать", level: 1 },
  { en: "lie", transcription: "[лай]", ru: "лежать", level: 1 },
  { en: "sleep", transcription: "[слип]", ru: "спать", level: 1 },
  { en: "wake up", transcription: "[уэйк ап]", ru: "просыпаться", level: 1 },
  { en: "eat breakfast", transcription: "[ит брэкфаст]", ru: "завтракать", level: 1 },
  { en: "eat lunch", transcription: "[ит ланч]", ru: "обедать", level: 1 },
  { en: "eat dinner", transcription: "[ит динер]", ru: "ужинать", level: 1 },
  { en: "wash", transcription: "[уош]", ru: "мыть", level: 1 },
  { en: "clean", transcription: "[клин]", ru: "чистить", level: 1 },
  { en: "cook", transcription: "[кук]", ru: "готовить", level: 1 },
  { en: "drive", transcription: "[драйв]", ru: "водить", level: 1 },
  { en: "travel", transcription: "[трэвел]", ru: "путешествовать", level: 1 },
  { en: "teach", transcription: "[тич]", ru: "учить", level: 1 },
  { en: "read book", transcription: "[рид бук]", ru: "читать книгу", level: 1 },
  { en: "write letter", transcription: "[райт леттер]", ru: "писать письмо", level: 1 },
  { en: "watch  movie", transcription: "[уотч муви]", ru: "смотреть фильм", level: 1 },
  { en: "listen music", transcription: "[лисэн мьюзик]", ru: "слушать музыку", level: 1 },
  { en: "play game", transcription: "[плэй гейм]", ru: "играть в игру", level: 1 },
  { en: "go to school", transcription: "[гоу ту школ]", ru: "идти в школу", level: 1 },
  { en: "go to work", transcription: "[гоу ту уорк]", ru: "идти на работу", level: 1 },
  { en: "go home", transcription: "[гоу хоум]", ru: "идти домой", level: 1 },
  { en: "come home", transcription: "[кам хоум]", ru: "прийти домой", level: 1 },
  { en: "stay home", transcription: "[стэй хоум]", ru: "оставаться дома", level: 1 },
  { en: "good morning", transcription: "[гуд монинг]", ru: "доброе утро", level: 1 },
  { en: "good afternoon", transcription: "[гуд афтернун]", ru: "добрый день", level: 1 },
  { en: "good evening", transcription: "[гуд ивнинг]", ru: "добрый вечер", level: 1 },
  { en: "good night", transcription: "[гуд найт]", ru: "спокойной ночи", level: 1 },
  { en: "hi", transcription: "[хай]", ru: "привет", level: 1 },
  { en: "how are you", transcription: "[хау ар ю]", ru: "как дела?", level: 1 },
  { en: "i am fine", transcription: "[ай эм файн]", ru: "у меня все хорошо", level: 1 },
  { en: "and you", transcription: "[энд ю]", ru: "а у тебя?", level: 1 },
  { en: "what is your name", transcription: "[уот из йор нэйм]", ru: "как тебя зовут?", level: 1 },
  { en: "my name is", transcription: "[май нэйм из]", ru: "меня зовут", level: 1 },
  { en: "nice to meet you", transcription: "[найс ту мит ю]", ru: "приятно познакомиться", level: 1 },
  { en: "where are you from", transcription: "[уэр ар ю фром]", ru: "откуда ты?", level: 1 },
  { en: "i am from", transcription: "[ай эм фром]", ru: "я из", level: 1 },
  { en: "do you speak english", transcription: "[ду ю спик инглиш]", ru: "ты говоришь по-английски?", level: 1 },
  { en: "a little", transcription: "[э литл]", ru: "немного", level: 1 },
  { en: "i don't understand", transcription: "[ай доунт андерстэнд]", ru: "я не понимаю", level: 1 },
  { en: "can you repeat that", transcription: "[кэн ю рипит зэт]", ru: "можешь повторить?", level: 1 },
  { en: "what is this", transcription: "[уот из зис]", ru: "что это?", level: 1 },
  { en: "what is that", transcription: "[уот из зэт]", ru: "что то?", level: 1 },
  { en: "who is this", transcription: "[ху из зис]", ru: "кто это?", level: 1 },
  { en: "who is that", transcription: "[ху из зэт]", ru: "кто то?", level: 1 },
  { en: "where is", transcription: "[уэр из]", ru: "где есть?", level: 1 },
  { en: "here", transcription: "[хийр]", ru: "здесь", level: 1 },
  { en: "there", transcription: "[зэр]", ru: "там", level: 1 },
  { en: "left", transcription: "[лефт]", ru: "лево", level: 1 },
  { en: "straight", transcription: "[стрейт]", ru: "прямо", level: 1 },
  { en: "north", transcription: "[норз]", ru: "север", level: 1 },
  { en: "south", transcription: "[саус]", ru: "юг", level: 1 },
  { en: "east", transcription: "[ист]", ru: "восток", level: 1 },
  { en: "west", transcription: "[уэст]", ru: "запад", level: 1 },
  { en: "up", transcription: "[ап]", ru: "вверх", level: 1 },
  { en: "down", transcription: "[даун]", ru: "вниз", level: 1 },
  { en: "in", transcription: "[ин]", ru: "в", level: 1 },
  { en: "out", transcription: "[аут]", ru: "из", level: 1 },
  { en: "on", transcription: "[он]", ru: "на", level: 1 },

  // Level 2 - Elementary
  { en: "budget", transcription: "[ˈбаджит]", ru: "бюджет", level: 2 },
  { en: "balance", transcription: "[ˈбэлэнс]", ru: "баланс", level: 2 },
  { en: "income", transcription: "[ˈинкам]", ru: "доход", level: 2 },
  { en: "expense", transcription: "[иксˈпэнс]", ru: "расход", level: 2 },
  { en: "savings", transcription: "[ˈсэйвингз]", ru: "накопления", level: 2 },
  { en: "profit", transcription: "[ˈпрофит]", ru: "прибыль", level: 2 },
  { en: "growth", transcription: "[гроус]", ru: "рост", level: 2 },
  { en: "success", transcription: "[сакˈсэс]", ru: "успех", level: 2 },
  { en: "improve", transcription: "[имˈпрув]", ru: "улучшать", level: 2 },
  { en: "achieve", transcription: "[эˈчив]", ru: "достигать", level: 2 },
  { en: "market", transcription: "[ˈмаркит]", ru: "рынок", level: 2 },
  { en: "price", transcription: "[прайс]", ru: "цена", level: 2 },
  { en: "value", transcription: "[ˈвэлью]", ru: "ценность", level: 2 },
  { en: "trade", transcription: "[трэйд]", ru: "торговля", level: 2 },
  { en: "manage", transcription: "[ˈмэнидж]", ru: "управлять", level: 2 },
  { en: "change", transcription: "[чэйндж]", ru: "менять", level: 2 },
  { en: "order", transcription: "[ˈордэр]", ru: "заказ", level: 2 },
  { en: "number", transcription: "[ˈнамбэр]", ru: "число", level: 2 },
  { en: "group", transcription: "[груп]", ru: "группа", level: 2 },
  { en: "problem", transcription: "[ˈпроблэм]", ru: "проблема", level: 2 },
  { en: "fact", transcription: "[фэкт]", ru: "факт", level: 2 },
  { en: "result", transcription: "[риˈзалт]", ru: "результат", level: 2 },
  { en: "question", transcription: "[ˈквэсчэн]", ru: "вопрос", level: 2 },
  { en: "answer", transcription: "[ˈэнсэр]", ru: "ответ", level: 2 },
  { en: "reason", transcription: "[ˈризн]", ru: "причина", level: 2 },
  { en: "study", transcription: "[ˈстади]", ru: "изучать", level: 2 },
  { en: "program", transcription: "[ˈпроугрэм]", ru: "программа", level: 2 },
  { en: "point", transcription: "[пойнт]", ru: "точка", level: 2 },
  { en: "company", transcription: "[ˈкампэни]", ru: "компания", level: 2 },
  { en: "system", transcription: "[ˈсистэм]", ru: "система", level: 2 },
  { en: "area", transcription: "[ˈэриэ]", ru: "область", level: 2 },
  { en: "power", transcription: "[ˈпауэр]", ru: "сила", level: 2 },
  { en: "idea", transcription: "[айˈдиэ]", ru: "идея", level: 2 },
  { en: "plan", transcription: "[плэн]", ru: "план", level: 2 },
  { en: "line", transcription: "[лайн]", ru: "линия", level: 2 },
  { en: "example", transcription: "[игˈзэмпл]", ru: "пример", level: 2 },
  { en: "thing", transcription: "[синг]", ru: "вещь", level: 2 },
  { en: "service", transcription: "[ˈсёрвис]", ru: "сервис", level: 2 },
  { en: "report", transcription: "[риˈпорт]", ru: "отчёт", level: 2 },
  { en: "case", transcription: "[кэйс]", ru: "случай", level: 2 },
  { en: "rate", transcription: "[рэйт]", ru: "ставка", level: 2 },
  { en: "cost", transcription: "[кост]", ru: "стоимость", level: 2 },
  { en: "office", transcription: "[ˈофис]", ru: "офис", level: 2 },
  { en: "share", transcription: "[шэр]", ru: "доля", level: 2 },
  { en: "support", transcription: "[сэˈпорт]", ru: "поддержка", level: 2 },
  { en: "control", transcription: "[кэнˈтроул]", ru: "контроль", level: 2 },
  { en: "develop", transcription: "[диˈвэлэп]", ru: "развивать", level: 2 },
  { en: "produce", transcription: "[прэˈдьюс]", ru: "производить", level: 2 },
  { en: "offer", transcription: "[ˈофэр]", ru: "предлагать", level: 2 },
  { en: "receive", transcription: "[риˈсив]", ru: "получать", level: 2 },
  { en: "decide", transcription: "[диˈсайд]", ru: "решать", level: 2 },
  { en: "return", transcription: "[риˈтёрн]", ru: "возвращать", level: 2 },
  { en: "build", transcription: "[билд]", ru: "строить", level: 2 },
  { en: "spend", transcription: "[спэнд]", ru: "тратить", level: 2 },
  { en: "grow", transcription: "[гроу]", ru: "расти", level: 2 },
  { en: "allow", transcription: "[эˈлау]", ru: "позволять", level: 2 },
  { en: "add", transcription: "[эд]", ru: "добавлять", level: 2 },
  { en: "meet", transcription: "[мит]", ru: "встречать", level: 2 },
  { en: "pay", transcription: "[пэй]", ru: "платить", level: 2 },
  { en: "lead", transcription: "[лид]", ru: "вести", level: 2 },
  { en: "continue", transcription: "[кэнˈтинью]", ru: "продолжать", level: 2 },
  { en: "set", transcription: "[сэт]", ru: "устанавливать", level: 2 },
  { en: "interest", transcription: "[ˈинтрэст]", ru: "интерес", level: 2 },
  { en: "important", transcription: "[имˈпортэнт]", ru: "важный", level: 2 },
  { en: "possible", transcription: "[ˈпосэбл]", ru: "возможный", level: 2 },
  { en: "early", transcription: "[ˈёрли]", ru: "ранний", level: 2 },
  { en: "young", transcription: "[янг]", ru: "молодой", level: 2 },
  { en: "general", transcription: "[ˈджэнэрэл]", ru: "общий", level: 2 },
  { en: "special", transcription: "[ˈспэшэл]", ru: "особый", level: 2 },
  { en: "free", transcription: "[фри]", ru: "свободный", level: 2 },
  { en: "clear", transcription: "[клир]", ru: "ясный", level: 2 },
  { en: "sure", transcription: "[шур]", ru: "уверенный", level: 2 },
  { en: "full", transcription: "[фул]", ru: "полный", level: 2 },
  { en: "easy", transcription: "[ˈизи]", ru: "лёгкий", level: 2 },
  { en: "hard", transcription: "[хард]", ru: "трудный", level: 2 },
  { en: "strong", transcription: "[стронг]", ru: "сильный", level: 2 },
  { en: "happy", transcription: "[ˈхэпи]", ru: "счастливый", level: 2 },
  { en: "ready", transcription: "[ˈрэди]", ru: "готовый", level: 2 },
  { en: "different", transcription: "[ˈдифэрэнт]", ru: "разный", level: 2 },
  { en: "public", transcription: "[ˈпаблик]", ru: "публичный", level: 2 },
  { en: "simple", transcription: "[ˈсимпл]", ru: "простой", level: 2 },
  { en: "whole", transcription: "[хоул]", ru: "целый", level: 2 },
  { en: "common", transcription: "[ˈкомэн]", ru: "общий", level: 2 },
  { en: "real", transcription: "[риэл]", ru: "реальный", level: 2 },
  { en: "able", transcription: "[ˈэйбл]", ru: "способный", level: 2 },
  { en: "available", transcription: "[эˈвэйлэбл]", ru: "доступный", level: 2 },
  { en: "certain", transcription: "[ˈсёртн]", ru: "определённый", level: 2 },
  { en: "current", transcription: "[ˈкарэнт]", ru: "текущий", level: 2 },
  { en: "recent", transcription: "[ˈрисэнт]", ru: "недавний", level: 2 },
  { en: "final", transcription: "[ˈфайнл]", ru: "финальный", level: 2 },
  { en: "open", transcription: "[ˈоупэн]", ru: "открытый", level: 2 },
  { en: "present", transcription: "[ˈпрэзэнт]", ru: "настоящий", level: 2 },
  { en: "single", transcription: "[ˈсингл]", ru: "единственный", level: 2 },
  { en: "personal", transcription: "[ˈпёрсэнл]", ru: "личный", level: 2 },
  { en: "major", transcription: "[ˈмэйджэр]", ru: "основной", level: 2 },
  { en: "social", transcription: "[ˈсоушэл]", ru: "социальный", level: 2 },
  { en: "natural", transcription: "[ˈнэчэрэл]", ru: "натуральный", level: 2 },
  { en: "total", transcription: "[ˈтоутл]", ru: "итого", level: 2 },
  { en: "ability", transcription: "[эˈбилити]", ru: "способность", level: 2 },
  { en: "accept", transcription: "[экˈсепт]", ru: "принимать", level: 2 },
  { en: "active", transcription: "[ˈэктив]", ru: "активный", level: 2 },
  { en: "advice", transcription: "[эдˈвайс]", ru: "совет", level: 2 },
  { en: "afraid", transcription: "[эˈфрейд]", ru: "напуганный", level: 2 },
  { en: "agree", transcription: "[эˈгри]", ru: "соглашаться", level: 2 },
  { en: "alone", transcription: "[эˈлоун]", ru: "один", level: 2 },
  { en: "always", transcription: "[ˈɔлˌвейз]", ru: "всегда", level: 2 },
  { en: "amazing", transcription: "[эˈмейзинг]", ru: "удивительный", level: 2 },
  { en: "angry", transcription: "[ˈэнгри]", ru: "сердитый", level: 2 },
  { en: "animal", transcription: "[ˈэнимэл]", ru: "животное", level: 2 },
  { en: "another", transcription: "[эˈназэр]", ru: "другой", level: 2 },
  { en: "appear", transcription: "[эˈпир]", ru: "появляться", level: 2 },
  { en: "arrive", transcription: "[эˈрайв]", ru: "прибывать", level: 2 },
  { en: "awful", transcription: "[ˈɔфул]", ru: "ужасный", level: 2 },
  { en: "beautiful", transcription: "[ˈбьютифул]", ru: "красивый", level: 2 },
  { en: "believe", transcription: "[биˈлив]", ru: "верить", level: 2 },
  { en: "better", transcription: "[ˈбетэр]", ru: "лучше", level: 2 },
  { en: "boring", transcription: "[ˈборинɡ]", ru: "скучный", level: 2 },
  { en: "bring", transcription: "[бринɡ]", ru: "приносить", level: 2 },
  { en: "busy", transcription: "[ˈбизи]", ru: "занятой", level: 2 },
  { en: "career", transcription: "[кэˈрир]", ru: "карьера", level: 2 },
  { en: "careful", transcription: "[ˈкэрфул]", ru: "осторожный", level: 2 },
  { en: "century", transcription: "[ˈсенчури]", ru: "век", level: 2 },
  { en: "certainly", transcription: "[ˈсёртинли]", ru: "конечно", level: 2 },
  { en: "chance", transcription: "[чанс]", ru: "шанс", level: 2 },
  { en: "cheap", transcription: "[чип]", ru: "дешевый", level: 2 },
  { en: "choose", transcription: "[чуз]", ru: "выбирать", level: 2 },
  { en: "clever", transcription: "[ˈклевэр]", ru: "умный", level: 2 },
  { en: "close", transcription: "[клоуз]", ru: "закрывать", level: 2 },
  { en: "collect", transcription: "[кэˈлект]", ru: "собирать", level: 2 },
  { en: "comfortable", transcription: "[ˈкамфёртэбл]", ru: "удобный", level: 2 },
  { en: "complete", transcription: "[кэмˈплит]", ru: "завершать", level: 2 },
  { en: "connect", transcription: "[кэˈнект]", ru: "соединять", level: 2 },
  { en: "contain", transcription: "[кэнˈтейн]", ru: "содержать", level: 2 },
  { en: "correct", transcription: "[кэˈрект]", ru: "правильный", level: 2 },
  { en: "country", transcription: "[ˈкантри]", ru: "страна", level: 2 },
  { en: "creative", transcription: "[криˈейтив]", ru: "творческий", level: 2 },
  { en: "culture", transcription: "[ˈкалчар]", ru: "культура", level: 2 },
  { en: "customer", transcription: "[ˈкастэмэр]", ru: "покупатель", level: 2 },
  { en: "dangerous", transcription: "[ˈдейнджэрэс]", ru: "опасный", level: 2 },
  { en: "delicious", transcription: "[диˈлишэс]", ru: "вкусный", level: 2 },
  { en: "difficult", transcription: "[ˈдификэлт]", ru: "трудный", level: 2 },
  { en: "disappear", transcription: "[ˌдисэˈпир]", ru: "исчезать", level: 2 },
  { en: "discover", transcription: "[диˈскавэр]", ru: "открывать", level: 2 },
  { en: "distance", transcription: "[ˈдистэнс]", ru: "расстояние", level: 2 },
  { en: "dream", transcription: "[дрим]", ru: "мечтать", level: 2 },
  { en: "education", transcription: "[ˌэджуˈкейшэн]", ru: "образование", level: 2 },
  { en: "effort", transcription: "[ˈэфэрт]", ru: "усилие", level: 2 },
  { en: "empty", transcription: "[ˈэмпти]", ru: "пустой", level: 2 },
  { en: "enjoy", transcription: "[инˈджой]", ru: "наслаждаться", level: 2 },
  { en: "enter", transcription: "[ˈентэр]", ru: "входить", level: 2 },
  { en: "event", transcription: "[иˈвент]", ru: "событие", level: 2 },
  { en: "excellent", transcription: "[ˈексэлэнт]", ru: "отличный", level: 2 },
  { en: "excited", transcription: "[икˈсайтид]", ru: "взволнованный", level: 2 },
  { en: "explain", transcription: "[икˈсплейн]", ru: "объяснять", level: 2 },
  { en: "explore", transcription: "[икˈсплор]", ru: "исследовать", level: 2 },
  { en: "famous", transcription: "[ˈфеймэс]", ru: "известный", level: 2 },
  { en: "fantastic", transcription: "[фэнˈтэстик]", ru: "фантастический", level: 2 },
  { en: "favourite", transcription: "[ˈфейвэрит]", ru: "любимый", level: 2 },
  { en: "feature", transcription: "[ˈфичер]", ru: "особенность", level: 2 },
  { en: "finish", transcription: "[ˈфиниш]", ru: "заканчивать", level: 2 },
  { en: "foreign", transcription: "[ˈфорин]", ru: "иностранный", level: 2 },
  { en: "forever", transcription: "[фэрˈевэр]", ru: "навсегда", level: 2 },
  { en: "forget", transcription: "[фэрˈгет]", ru: "забывать", level: 2 },
  { en: "friendly", transcription: "[ˈфрендли]", ru: "дружелюбный", level: 2 },
  { en: "future", transcription: "[ˈфьючер]", ru: "будущее", level: 2 },
  { en: "generous", transcription: "[ˈдженэрэс]", ru: "щедрый", level: 2 },
  { en: "government", transcription: "[ˈгавэрнмэнт]", ru: "правительство", level: 2 },
  { en: "great", transcription: "[грейт]", ru: "великий", level: 2 },
  { en: "happiness", transcription: "[ˈхэпинэс]", ru: "счастье", level: 2 },
  { en: "healthy", transcription: "[ˈхелси]", ru: "здоровый", level: 2 },
  { en: "holiday", transcription: "[ˈхолидей]", ru: "отпуск", level: 2 },
  { en: "honest", transcription: "[ˈонист]", ru: "честный", level: 2 },
  { en: "hope", transcription: "[хоуп]", ru: "надежда", level: 2 },
  { en: "horrible", transcription: "[ˈхорэбл]", ru: "ужасный", level: 2 },
  { en: "imagine", transcription: "[иˈмэджин]", ru: "воображать", level: 2 },
  { en: "information", transcription: "[ˌинфэрˈмейшэн]", ru: "информация", level: 2 },
  { en: "international", transcription: "[ˌинтэрˈнэшэнэл]", ru: "международный", level: 2 },
  { en: "journey", transcription: "[ˈджорни]", ru: "путешествие", level: 2 },
  { en: "kitchen", transcription: "[ˈкитчин]", ru: "кухня", level: 2 },
  { en: "laugh", transcription: "[лаф]", ru: "смеяться", level: 2 },
  { en: "learn", transcription: "[лёрн]", ru: "учиться", level: 2 },
  { en: "library", transcription: "[ˈлайбрэри]", ru: "библиотека", level: 2 },
  { en: "listen", transcription: "[ˈлисн]", ru: "слушать", level: 2 },
  { en: "local", transcription: "[ˈлоукэл]", ru: "местный", level: 2 },
  { en: "lonely", transcription: "[ˈлоунли]", ru: "одинокий", level: 2 },
  { en: "machine", transcription: "[мэˈшин]", ru: "машина", level: 2 },
  { en: "material", transcription: "[мэˈтириэл]", ru: "материал", level: 2 },
  { en: "memory", transcription: "[ˈмемэри]", ru: "память", level: 2 },
  { en: "message", transcription: "[ˈмесидж]", ru: "сообщение", level: 2 },
  { en: "military", transcription: "[ˈмилитери]", ru: "военный", level: 2 },
  { en: "minus", transcription: "[ˈмайнэс]", ru: "минус", level: 2 },
  { en: "minute", transcription: "[ˈминит]", ru: "минута", level: 2 },
  { en: "modern", transcription: "[ˈмодэрн]", ru: "современный", level: 2 },
  { en: "moment", transcription: "[ˈмоумэнт]", ru: "момент", level: 2 },
  { en: "money", transcription: "[ˈмани]", ru: "деньги", level: 2 },
  { en: "movie", transcription: "[ˈмуви]", ru: "фильм", level: 2 },
  { en: "museum", transcription: "[мьюˈзиэм]", ru: "музей", level: 2 },
  { en: "apron", transcription: "[эˈпрэн]", ru: "фартук", level: 2 },
  { en: "blouse", transcription: "[блауз]", ru: "блузка", level: 2 },
  { en: "boots", transcription: "[бутс]", ru: "ботинки", level: 2 },
  { en: "bracelet", transcription: "[ˈбрэйслит]", ru: "браслет", level: 2 },
  { en: "cap", transcription: "[кэп]", ru: "кепка", level: 2 },
  { en: "cardigan", transcription: "[ˈкардигэн]", ru: "кардиган", level: 2 },
  { en: "coat", transcription: "[коут]", ru: "пальто", level: 2 },
  { en: "collar", transcription: "[ˈколэр]", ru: "воротник", level: 2 },
  { en: "costume", transcription: "[ˈкостюм]", ru: "костюм", level: 2 },
  { en: "dress", transcription: "[дрэс]", ru: "платье", level: 2 },
  { en: "glove", transcription: "[глав]", ru: "перчатка", level: 2 },
  { en: "hoodie", transcription: "[ˈхуди]", ru: "толстовка", level: 2 },
  { en: "jacket", transcription: "[ˈджэкит]", ru: "куртка", level: 2 },
  { en: "jeans", transcription: "[джинс]", ru: "джинсы", level: 2 },
  { en: "jewelry", transcription: "[ˈджуэлри]", ru: "украшения", level: 2 },
  { en: "mitten", transcription: "[ˈмитэн]", ru: "варежка", level: 2 },
  { en: "pajamas", transcription: "[пэˈджамэз]", ru: "пижама", level: 2 },
  { en: "pants", transcription: "[пэнтс]", ru: "брюки", level: 2 },
  { en: "scarf", transcription: "[скарф]", ru: "шарф", level: 2 },
  { en: "shirt", transcription: "[шёрт]", ru: "рубашка", level: 2 },
  { en: "shorts", transcription: "[шортс]", ru: "шорты", level: 2 },
  { en: "skirt", transcription: "[скёрт]", ru: "юбка", level: 2 },
  { en: "sock", transcription: "[сок]", ru: "носок", level: 2 },
  { en: "suit", transcription: "[сьют]", ru: "костюм", level: 2 },
  { en: "sweater", transcription: "[ˈсвэтэр]", ru: "свитер", level: 2 },
  { en: "t-shirt", transcription: "[ти-шёрт]", ru: "футболка", level: 2 },
  { en: "tie", transcription: "[тай]", ru: "галстук", level: 2 },
  { en: "underwear", transcription: "[ˈандэˌвэр]", ru: "нижнее белье", level: 2 },
  { en: "vest", transcription: "[вэст]", ru: "жилет", level: 2 },
  { en: "wardrobe", transcription: "[ˈвардроуб]", ru: "гардероб", level: 2 },
  { en: "attic", transcription: "[ˈэтик]", ru: "чердак", level: 2 },
  { en: "balcony", transcription: "[ˈбэлкони]", ru: "балкон", level: 2 },
  { en: "basement", transcription: "[ˈбэйсмэнт]", ru: "подвал", level: 2 },
  { en: "bathtub", transcription: "[ˈбэˌстаб]", ru: "ванна", level: 2 },
  { en: "cushion", transcription: "[ˈкушин]", ru: "подушка", level: 2 },
  { en: "fireplace", transcription: "[ˈфайэрплэйс]", ru: "камин", level: 2 },
  { en: "faucet", transcription: "[ˈфосит]", ru: "кран", level: 2 },
  { en: "fence", transcription: "[фэнс]", ru: "забор", level: 2 },
  { en: "furniture", transcription: "[ˈфёрничэр]", ru: "мебель", level: 2 },
  { en: "garage", transcription: "[гэˈраж]", ru: "гараж", level: 2 },
  { en: "hallway", transcription: "[ˈхолвэй]", ru: "прихожая", level: 2 },
  { en: "lamp", transcription: "[лэмп]", ru: "лампа", level: 2 },
  { en: "mirror", transcription: "[ˈмирэр]", ru: "зеркало", level: 2 },
  { en: "oven", transcription: "[ˈавэн]", ru: "духовка", level: 2 },
  { en: "patio", transcription: "[ˈпэтиоу]", ru: "патио", level: 2 },
  { en: "pillow", transcription: "[ˈпилоу]", ru: "подушка", level: 2 },
  { en: "rug", transcription: "[раг]", ru: "ковер", level: 2 },
  { en: "shelf", transcription: "[шэлф]", ru: "полка", level: 2 },
  { en: "sink", transcription: "[синк]", ru: "раковина", level: 2 },
  { en: "toilet", transcription: "[ˈтойлит]", ru: "туалет", level: 2 },
  { en: "towel", transcription: "[ˈтауэл]", ru: "полотенце", level: 2 },
  { en: "wallpaper", transcription: "[ˈволˌпэйпэр]", ru: "обои", level: 2 },
  { en: "window", transcription: "[ˈвиндоу]", ru: "окно", level: 2 },
  { en: "yard", transcription: "[ярд]", ru: "двор", level: 2 },
  { en: "amazed", transcription: "[эˈмэйзд]", ru: "пораженный", level: 2 },
  { en: "bored", transcription: "[борд]", ru: "скучающий", level: 2 },
  { en: "calm", transcription: "[кам]", ru: "спокойный", level: 2 },
  { en: "confused", transcription: "[кэнˈфьюзд]", ru: "смущенный", level: 2 },
  { en: "curious", transcription: "[ˈкюриэс]", ru: "любопытный", level: 2 },
  { en: "disappointed", transcription: "[ˌдисэˈпойнˌтид]", ru: "разочарованный", level: 2 },
  { en: "embarrassed", transcription: "[эмˈбэˌрэст]", ru: "смущенный", level: 2 },
  { en: "envious", transcription: "[ˈэнвиэс]", ru: "завистливый", level: 2 },
  { en: "exhausted", transcription: "[игˈзостид]", ru: "измученный", level: 2 },
  { en: "frustrated", transcription: "[ˈфрасˌтрэйˌтид]", ru: "расстроенный", level: 2 },
  { en: "grateful", transcription: "[ˈгрэйтфул]", ru: "благодарный", level: 2 },
  { en: "guilty", transcription: "[ˈгилти]", ru: "виновный", level: 2 },
  { en: "nervous", transcription: "[ˈнёрвэс]", ru: "нервный", level: 2 },
  { en: "proud", transcription: "[прауд]", ru: "гордый", level: 2 },
  { en: "relieved", transcription: "[риˈливд]", ru: "облегченный", level: 2 },
  { en: "shocked", transcription: "[шокт]", ru: "шокированный", level: 2 },
  { en: "sleepy", transcription: "[ˈслипи]", ru: "сонный", level: 2 },
  { en: "stressed", transcription: "[стрэст]", ru: "напряженный", level: 2 },
  { en: "surprised", transcription: "[сэрˈпрайзд]", ru: "удивленный", level: 2 },
  { en: "thoughtful", transcription: "[ˈсотфул]", ru: "задумчивый", level: 2 },
  { en: "annoyed", transcription: "[эˈнойд]", ru: "раздраженный", level: 2 },
  { en: "delighted", transcription: "[диˈлайˌтид]", ru: "восхищенный", level: 2 },
  { en: "gloomy", transcription: "[ˈглуми]", ru: "мрачный", level: 2 },
  { en: "optimistic", transcription: "[ˌоптиˈмистик]", ru: "оптимистичный", level: 2 },
  { en: "pessimistic", transcription: "[ˌпэсиˈмистик]", ru: "пессимистичный", level: 2 },
  { en: "radiant", transcription: "[ˈрэйдиэнт]", ru: "сияющий", level: 2 },
  { en: "serene", transcription: "[сэˈрин]", ru: "безмятежный", level: 2 },
  { en: "thunderstorms", transcription: "[ˈсандэрˌстормз]", ru: "грозы", level: 2 },
  { en: "blizzard", transcription: "[ˈблэзэрд]", ru: "метель", level: 2 },
  { en: "breeze", transcription: "[бриз]", ru: "ветерок", level: 2 },
  { en: "drizzle", transcription: "[ˈдризл]", ru: "изморось", level: 2 },
  { en: "fog", transcription: "[фог]", ru: "туман", level: 2 },
  { en: "hail", transcription: "[хэил]", ru: "град", level: 2 },
  { en: "humid", transcription: "[ˈхьюмид]", ru: "влажный", level: 2 },
  { en: "lightning", transcription: "[ˈлайтнин]", ru: "молния", level: 2 },
  { en: "mist", transcription: "[мист]", ru: "дымка", level: 2 },
  { en: "overcast", transcription: "[ˌоувэрˈкаст]", ru: "пасмурный", level: 2 },
  { en: "shower", transcription: "[ˈшауэр]", ru: "ливень", level: 2 },
  { en: "sleet", transcription: "[слит]", ru: "дождь со снегом", level: 2 },
  { en: "smog", transcription: "[смог]", ru: "смог", level: 2 },
  { en: "storm", transcription: "[сторм]", ru: "шторм", level: 2 },
  { en: "sunny", transcription: "[ˈсани]", ru: "солнечный", level: 2 },
  { en: "thaw", transcription: "[со]", ru: "оттепель", level: 2 },
  { en: "cyclone", transcription: "[ˈсайклоун]", ru: "циклон", level: 2 },
  { en: "gale", transcription: "[гэил]", ru: "шторм", level: 2 },
  { en: "hurricane", transcription: "[ˈхёриˌкэйн]", ru: "ураган", level: 2 },
  { en: "rainbow", transcription: "[ˈрэйнбоу]", ru: "радуга", level: 2 },
  { en: "tornado", transcription: "[торˈнэйдоу]", ru: "торнадо", level: 2 },
  { en: "typhoon", transcription: "[тайˈфун]", ru: "тайфун", level: 2 },
  { en: "windy", transcription: "[ˈвинди]", ru: "ветреный", level: 2 },
  { en: "chilly", transcription: "[ˈчили]", ru: "прохладный", level: 2 },
  { en: "frost", transcription: "[фрост]", ru: "мороз", level: 2 },
  { en: "mild", transcription: "[майлд]", ru: "мягкий", level: 2 },
  { en: "soccer", transcription: "[ˈсо́кэр]", ru: "футбол", level: 2 },
  { en: "basketball", transcription: "[ˈба́скэтбо́л]", ru: "баскетбол", level: 2 },
  { en: "tennis", transcription: "[ˈтэ́нис]", ru: "теннис", level: 2 },
  { en: "swimming", transcription: "[ˈсви́мин]", ru: "плавание", level: 2 },
  { en: "hiking", transcription: "[ˈха́йкин]", ru: "поход", level: 2 },
  { en: "player", transcription: "[ˈплэ́йэр]", ru: "игрок", level: 2 },
  { en: "coach", transcription: "[ˈко́уч]", ru: "тренер", level: 2 },
  { en: "stadium", transcription: "[ˈстэ́диум]", ru: "стадион", level: 2 },
  { en: "medal", transcription: "[ˈмэ́дэл]", ru: "медаль", level: 2 },
  { en: "victory", transcription: "[ˈви́ктори]", ru: "победа", level: 2 },
  { en: "forest", transcription: "[ˈфо́рист]", ru: "лес", level: 2 },
  { en: "mountain", transcription: "[ˈма́унтин]", ru: "гора", level: 2 },
  { en: "ocean", transcription: "[ˈо́ушэн]", ru: "океан", level: 2 },
  { en: "lake", transcription: "[ˈлэйк]", ru: "озеро", level: 2 },
  { en: "desert", transcription: "[ˈдэ́зэрт]", ru: "пустыня", level: 2 },
  { en: "flower", transcription: "[ˈфла́уэр]", ru: "цветок", level: 2 },
  { en: "tree", transcription: "[три]", ru: "дерево", level: 2 },
  { en: "plant", transcription: "[плант]", ru: "растение", level: 2 },
  { en: "bird", transcription: "[бёрд]", ru: "птица", level: 2 },
  { en: "insect", transcription: "[ˈи́нсэкт]", ru: "насекомое", level: 2 },
  { en: "cat", transcription: "[кэт]", ru: "кошка", level: 2 },
  { en: "dog", transcription: "[дог]", ru: "собака", level: 2 },
  { en: "horse", transcription: "[хорс]", ru: "лошадь", level: 2 },
  { en: "elephant", transcription: "[ˈэ́лифэнт]", ru: "слон", level: 2 },
  { en: "lion", transcription: "[ˈла́йэн]", ru: "лев", level: 2 },
  { en: "tiger", transcription: "[ˈта́йгэр]", ru: "тигр", level: 2 },
  { en: "bear", transcription: "[бэр]", ru: "медведь", level: 2 },
  { en: "fish", transcription: "[фиш]", ru: "рыба", level: 2 },
  { en: "butterfly", transcription: "[ˈба́тэрфлай]", ru: "бабочка", level: 2 },
  { en: "spider", transcription: "[ˈспа́йдэр]", ru: "паук", level: 2 },
  { en: "doctor", transcription: "[ˈдо́ктэр]", ru: "врач", level: 2 },
  { en: "teacher", transcription: "[ˈти́чэр]", ru: "учитель", level: 2 },
  { en: "engineer", transcription: "[ˌэн́джиˈни́эр]", ru: "инженер", level: 2 },
  { en: "chef", transcription: "[шэф]", ru: "повар", level: 2 },
  { en: "artist", transcription: "[ˈа́ртист]", ru: "художник", level: 2 },
  { en: "pilot", transcription: "[ˈпа́йлот]", ru: "пилот", level: 2 },
  { en: "builder", transcription: "[ˈби́лдээр]", ru: "строитель", level: 2 },
  { en: "writer", transcription: "[ˈра́йтэр]", ru: "писатель", level: 2 },
  { en: "mechanic", transcription: "[миˈкэ́ник]", ru: "механик", level: 2 },
  { en: "waiter", transcription: "[ˈвэ́йтэр]", ru: "официант", level: 2 },
  { en: "music", transcription: "[ˈмью́зик]", ru: "музыка", level: 2 },
  { en: "song", transcription: "[сон]", ru: "песня", level: 2 },
  { en: "instrument", transcription: "[ˈи́нструмэнт]", ru: "инструмент", level: 2 },
  { en: "guitar", transcription: "[гиˈта́р]", ru: "гитара", level: 2 },
  { en: "piano", transcription: "[пиˈа́но]", ru: "пианино", level: 2 },
  { en: "drum", transcription: "[драм]", ru: "барабан", level: 2 },
  { en: "singer", transcription: "[ˈси́нгэр]", ru: "певец", level: 2 },
  { en: "band", transcription: "[бэнд]", ru: "группа", level: 2 },
  { en: "concert", transcription: "[ˈко́нсэрт]", ru: "концерт", level: 2 },
  { en: "melody", transcription: "[ˈмэ́лоди]", ru: "мелодия", level: 2 },
  { en: "painting", transcription: "[ˈпэ́йнтин]", ru: "картина", level: 2 },
  { en: "sculpture", transcription: "[ˈска́лпчэр]", ru: "скульптура", level: 2 },
  { en: "gallery", transcription: "[ˈгэ́лэри]", ru: "галерея", level: 2 },
  { en: "exhibition", transcription: "[ˌэ́гзиˈби́шэн]", ru: "выставка", level: 2 },
  { en: "drawing", transcription: "[ˈдро́ин]", ru: "рисунок", level: 2 },
  { en: "creator", transcription: "[криˈэ́йтэр]", ru: "создатель", level: 2 },
  { en: "masterpiece", transcription: "[ˈма́стэрпи́с]", ru: "шедевр", level: 2 },
  { en: "style", transcription: "[стайл]", ru: "стиль", level: 2 },
  { en: "colour", transcription: "[ˈка́лэр]", ru: "цвет", level: 2 },
  { en: "texture", transcription: "[ˈтэ́кстчэр]", ru: "текстура", level: 2 },
  { en: "field", transcription: "[филд]", ru: "поле", level: 2 },
  { en: "river", transcription: "[ˈри́вэр]", ru: "река", level: 2 },
  { en: "valley", transcription: "[ˈвэ́ли]", ru: "долина", level: 2 },
  { en: "path", transcription: "[паθ]", ru: "тропа", level: 2 },
  { en: "cave", transcription: "[кэйв]", ru: "пещера", level: 2 },
  { en: "coral", transcription: "[ˈко́рэл]", ru: "коралл", level: 2 },
  { en: "jungle", transcription: "[ˈджа́нгл]", ru: "джунгли", level: 2 },
  { en: "coast", transcription: "[ко́уст]", ru: "побережье", level: 2 },
  { en: "peak", transcription: "[пи́к]", ru: "вершина", level: 2 },
  { en: "puppy", transcription: "[ˈпа́пи]", ru: "щенок", level: 2 },
  { en: "kitten", transcription: "[ˈки́тэн]", ru: "котенок", level: 2 },
  { en: "calf", transcription: "[каф]", ru: "теленок", level: 2 },
  { en: "foal", transcription: "[фо́ул]", ru: "жеребенок", level: 2 },
  { en: "cub", transcription: "[каб]", ru: "детеныш", level: 2 },
  { en: "flock", transcription: "[флок]", ru: "стадо", level: 2 },
  { en: "herd", transcription: "[хёрд]", ru: "стадо", level: 2 },
  { en: "pack", transcription: "[пэк]", ru: "стая", level: 2 },
  { en: "swarm", transcription: "[сворм]", ru: "рой", level: 2 },
  { en: "colony", transcription: "[ˈко́лони]", ru: "колония", level: 2 },
  { en: "gardener", transcription: "[ˈга́рдэнэр]", ru: "садовник", level: 2 },
  { en: "firefighter", transcription: "[ˈфа́йэрфа́йтэр]", ru: "пожарный", level: 2 },
  { en: "photographer", transcription: "[фэˈто́грэфэр]", ru: "фотограф", level: 2 },
  { en: "programmer", transcription: "[ˈпро́угрэмэр]", ru: "программист", level: 2 },
  { en: "dentist", transcription: "[ˈдэ́нтист]", ru: "стоматолог", level: 2 },
  { en: "baker", transcription: "[ˈбэ́йкэр]", ru: "пекарь", level: 2 },
  { en: "librarian", transcription: "[ла́йˈбрэ́риэн]", ru: "библиотекарь", level: 2 },
  { en: "accountant", transcription: "[эˈка́унтэнт]", ru: "бухгалтер", level: 2 },
  { en: "journalist", transcription: "[ˈджё́нэрлист]", ru: "журналист", level: 2 },
  { en: "orchestra", transcription: "[ˈо́ркистрэ]", ru: "оркестр", level: 2 },
  { en: "choir", transcription: "[ква́йэр]", ru: "хор", level: 2 },
  { en: "rhythm", transcription: "[ˈри́зэм]", ru: "ритм", level: 2 },
  { en: "lyrics", transcription: "[ˈли́рикс]", ru: "текст песни", level: 2 },
  { en: "composer", transcription: "[комˈпо́узэр]", ru: "композитор", level: 2 },
  { en: "ballet", transcription: "[ˈба́лэ]", ru: "балет", level: 2 },
  { en: "opera", transcription: "[ˈо́пэрэ]", ru: "опера", level: 2 },
  { en: "sculptor", transcription: "[ˈска́лптэр]", ru: "скульптор", level: 2 },

  // Level 3 - Intermediate
  { en: "capital", transcription: "[ˈкэпитл]", ru: "капитал", level: 3 },
  { en: "currency", transcription: "[ˈкарэнси]", ru: "валюта", level: 3 },
  { en: "deposit", transcription: "[диˈпозит]", ru: "вклад", level: 3 },
  { en: "invest", transcription: "[инˈвэст]", ru: "инвестировать", level: 3 },
  { en: "revenue", transcription: "[ˈрэвэнью]", ru: "выручка", level: 3 },
  { en: "transfer", transcription: "[ˈтрэнсфёр]", ru: "перевод", level: 3 },
  { en: "strategy", transcription: "[ˈстрэтэджи]", ru: "стратегия", level: 3 },
  { en: "valuable", transcription: "[ˈвэльюэбл]", ru: "ценный", level: 3 },
  { en: "patience", transcription: "[ˈпэйшэнс]", ru: "терпение", level: 3 },
  { en: "knowledge", transcription: "[ˈнолидж]", ru: "знание", level: 3 },
  { en: "account", transcription: "[эˈкаунт]", ru: "счёт", level: 3 },
  { en: "payment", transcription: "[ˈпэймэнт]", ru: "платёж", level: 3 },
  { en: "receipt", transcription: "[риˈсит]", ru: "квитанция", level: 3 },
  { en: "contract", transcription: "[ˈконтрэкт]", ru: "контракт", level: 3 },
  { en: "authority", transcription: "[оˈсорити]", ru: "авторитет", level: 3 },
  { en: "evidence", transcription: "[ˈэвидэнс]", ru: "доказательство", level: 3 },
  { en: "experience", transcription: "[иксˈпириэнс]", ru: "опыт", level: 3 },
  { en: "education", transcription: "[эджюˈкэйшн]", ru: "образование", level: 3 },
  { en: "community", transcription: "[кэˈмьюнити]", ru: "сообщество", level: 3 },
  { en: "technology", transcription: "[тэкˈнолэджи]", ru: "технология", level: 3 },
  { en: "situation", transcription: "[ситьюˈэйшн]", ru: "ситуация", level: 3 },
  { en: "activity", transcription: "[экˈтивити]", ru: "деятельность", level: 3 },
  { en: "material", transcription: "[мэˈтириэл]", ru: "материал", level: 3 },
  { en: "practice", transcription: "[ˈпрэктис]", ru: "практика", level: 3 },
  { en: "performance", transcription: "[пэˈформэнс]", ru: "производительность", level: 3 },
  { en: "environment", transcription: "[инˈвайрэнмэнт]", ru: "окружение", level: 3 },
  { en: "opportunity", transcription: "[опэˈтьюнити]", ru: "возможность", level: 3 },
  { en: "relationship", transcription: "[риˈлэйшншип]", ru: "отношения", level: 3 },
  { en: "management", transcription: "[ˈмэниджмэнт]", ru: "управление", level: 3 },
  { en: "development", transcription: "[диˈвэлэпмэнт]", ru: "развитие", level: 3 },
  { en: "operation", transcription: "[опэˈрэйшн]", ru: "операция", level: 3 },
  { en: "production", transcription: "[прэˈдакшн]", ru: "производство", level: 3 },
  { en: "agreement", transcription: "[эˈгримэнт]", ru: "соглашение", level: 3 },
  { en: "condition", transcription: "[кэнˈдишн]", ru: "условие", level: 3 },
  { en: "attention", transcription: "[эˈтэншн]", ru: "внимание", level: 3 },
  { en: "direction", transcription: "[дайˈрэкшн]", ru: "направление", level: 3 },
  { en: "difference", transcription: "[ˈдифрэнс]", ru: "разница", level: 3 },
  { en: "position", transcription: "[пэˈзишн]", ru: "позиция", level: 3 },
  { en: "standard", transcription: "[ˈстэндэрд]", ru: "стандарт", level: 3 },
  { en: "resource", transcription: "[риˈсорс]", ru: "ресурс", level: 3 },
  { en: "measure", transcription: "[ˈмэжэр]", ru: "измерять", level: 3 },
  { en: "compare", transcription: "[кэмˈпэр]", ru: "сравнивать", level: 3 },
  { en: "consider", transcription: "[кэнˈсидэр]", ru: "рассматривать", level: 3 },
  { en: "describe", transcription: "[дисˈкрайб]", ru: "описывать", level: 3 },
  { en: "determine", transcription: "[диˈтёрмин]", ru: "определять", level: 3 },
  { en: "establish", transcription: "[исˈтэблиш]", ru: "устанавливать", level: 3 },
  { en: "indicate", transcription: "[ˈиндикэйт]", ru: "указывать", level: 3 },
  { en: "involve", transcription: "[инˈволв]", ru: "вовлекать", level: 3 },
  { en: "maintain", transcription: "[мэйнˈтэйн]", ru: "поддерживать", level: 3 },
  { en: "obtain", transcription: "[эбˈтэйн]", ru: "получать", level: 3 },
  { en: "occur", transcription: "[эˈкёр]", ru: "происходить", level: 3 },
  { en: "operate", transcription: "[ˈопэрэйт]", ru: "оперировать", level: 3 },
  { en: "perform", transcription: "[пэˈформ]", ru: "выполнять", level: 3 },
  { en: "prepare", transcription: "[приˈпэр]", ru: "готовить", level: 3 },
  { en: "prevent", transcription: "[приˈвэнт]", ru: "предотвращать", level: 3 },
  { en: "protect", transcription: "[прэˈтэкт]", ru: "защищать", level: 3 },
  { en: "provide", transcription: "[прэˈвайд]", ru: "предоставлять", level: 3 },
  { en: "reduce", transcription: "[риˈдьюс]", ru: "уменьшать", level: 3 },
  { en: "remove", transcription: "[риˈмув]", ru: "удалять", level: 3 },
  { en: "replace", transcription: "[риˈплэйс]", ru: "заменять", level: 3 },
  { en: "require", transcription: "[риˈкуайэр]", ru: "требовать", level: 3 },
  { en: "respond", transcription: "[риˈспонд]", ru: "отвечать", level: 3 },
  { en: "select", transcription: "[сиˈлэкт]", ru: "выбирать", level: 3 },
  { en: "separate", transcription: "[ˈсэпэрэйт]", ru: "разделять", level: 3 },
  { en: "suggest", transcription: "[сэˈджэст]", ru: "предлагать", level: 3 },
  { en: "identify", transcription: "[айˈдэнтифай]", ru: "определять", level: 3 },
  { en: "effective", transcription: "[иˈфэктив]", ru: "эффективный", level: 3 },
  { en: "financial", transcription: "[файˈнэншэл]", ru: "финансовый", level: 3 },
  { en: "physical", transcription: "[ˈфизикэл]", ru: "физический", level: 3 },
  { en: "traditional", transcription: "[трэˈдишэнл]", ru: "традиционный", level: 3 },
  { en: "cultural", transcription: "[ˈкалчэрэл]", ru: "культурный", level: 3 },
  { en: "professional", transcription: "[прэˈфэшэнл]", ru: "профессиональный", level: 3 },
  { en: "significant", transcription: "[сигˈнификэнт]", ru: "значительный", level: 3 },
  { en: "similar", transcription: "[ˈсимилэр]", ru: "похожий", level: 3 },
  { en: "various", transcription: "[ˈвэриэс]", ru: "различный", level: 3 },
  { en: "specific", transcription: "[спэˈсифик]", ru: "конкретный", level: 3 },
  { en: "necessary", transcription: "[ˈнэсэсэри]", ru: "необходимый", level: 3 },
  { en: "potential", transcription: "[пэˈтэншэл]", ru: "потенциальный", level: 3 },
  { en: "additional", transcription: "[эˈдишэнл]", ru: "дополнительный", level: 3 },
  { en: "economic", transcription: "[икэˈномик]", ru: "экономический", level: 3 },
  { en: "commercial", transcription: "[кэˈмёршэл]", ru: "коммерческий", level: 3 },
  { en: "responsible", transcription: "[риˈспонсэбл]", ru: "ответственный", level: 3 },
  { en: "appropriate", transcription: "[эˈпроуприэт]", ru: "подходящий", level: 3 },
  { en: "competitive", transcription: "[кэмˈпэтитив]", ru: "конкурентный", level: 3 },
  { en: "independent", transcription: "[индиˈпэндэнт]", ru: "независимый", level: 3 },
  { en: "successful", transcription: "[сакˈсэсфул]", ru: "успешный", level: 3 },
  { en: "reasonable", transcription: "[ˈризнэбл]", ru: "разумный", level: 3 },
  { en: "alternative", transcription: "[олˈтёрнэтив]", ru: "альтернативный", level: 3 },
  { en: "essential", transcription: "[иˈсэншэл]", ru: "существенный", level: 3 },
  { en: "critical", transcription: "[ˈкритикэл]", ru: "критический", level: 3 },
  { en: "complex", transcription: "[ˈкомплэкс]", ru: "сложный", level: 3 },
  { en: "regular", transcription: "[ˈрэгьюлэр]", ru: "регулярный", level: 3 },
  { en: "primary", transcription: "[ˈпраймэри]", ru: "первичный", level: 3 },
  { en: "positive", transcription: "[ˈпозитив]", ru: "положительный", level: 3 },
  { en: "negative", transcription: "[ˈнэгэтив]", ru: "отрицательный", level: 3 },
  { en: "previous", transcription: "[ˈпривиэс]", ru: "предыдущий", level: 3 },
  { en: "serious", transcription: "[ˈсириэс]", ru: "серьёзный", level: 3 },
  { en: "political", transcription: "[пэˈлитикэл]", ru: "политический", level: 3 },
  { en: "legal", transcription: "[ˈлигэл]", ru: "юридический", level: 3 },
  { en: "acquire", transcription: "[эˈквайэ]", ru: "приобретать", level: 3 },
  { en: "adapt", transcription: "[эˈдэпт]", ru: "адаптировать", level: 3 },
  { en: "advocate", transcription: "[ˈэдвэкейт]", ru: "защищать (позицию)", level: 3 },
  { en: "allocate", transcription: "[ˈэлэкэйт]", ru: "выделять (ресурсы)", level: 3 },
  { en: "analyze", transcription: "[ˈэнэлайз]", ru: "анализировать", level: 3 },
  { en: "assess", transcription: "[эˈсэс]", ru: "оценивать", level: 3 },
  { en: "assume", transcription: "[эˈсьюм]", ru: "предполагать", level: 3 },
  { en: "bureaucracy", transcription: "[бьюˈроˌкрэси]", ru: "бюрократия", level: 3 },
  { en: "commence", transcription: "[кэˈменс]", ru: "начинать", level: 3 },
  { en: "compensate", transcription: "[ˈкомпенˌсэйт]", ru: "компенсировать", level: 3 },
  { en: "comply", transcription: "[кэмˈплай]", ru: "соответствовать", level: 3 },
  { en: "concede", transcription: "[кэнˈсид]", ru: "уступать", level: 3 },
  { en: "conclude", transcription: "[кэнˈклуд]", ru: "заключать", level: 3 },
  { en: "confine", transcription: "[кэнˈфайн]", ru: "ограничивать", level: 3 },
  { en: "conform", transcription: "[кэнˈформ]", ru: "соответствовать", level: 3 },
  { en: "confront", transcription: "[кэнˈфрант]", ru: "противостоять", level: 3 },
  { en: "consequence", transcription: "[ˈконсэˌкуэнс]", ru: "следствие", level: 3 },
  { en: "conserve", transcription: "[кэнˈсёрв]", ru: "сохранять", level: 3 },
  { en: "constitute", transcription: "[ˈконстиˌтьют]", ru: "составлять", level: 3 },
  { en: "consult", transcription: "[кэнˈсалт]", ru: "консультироваться", level: 3 },
  { en: "consume", transcription: "[кэнˈсьюм]", ru: "потреблять", level: 3 },
  { en: "contemplate", transcription: "[ˈконтемˌплэйт]", ru: "обдумывать", level: 3 },
  { en: "contradict", transcription: "[ˌконтрэˈдикт]", ru: "противоречить", level: 3 },
  { en: "contribute", transcription: "[кэнˈтрибьют]", ru: "вносить вклад", level: 3 },
  { en: "convene", transcription: "[кэнˈвин]", ru: "созывать", level: 3 },
  { en: "convert", transcription: "[кэнˈвёрт]", ru: "преобразовывать", level: 3 },
  { en: "cooperate", transcription: "[коуˈопэрэйт]", ru: "сотрудничать", level: 3 },
  { en: "correspond", transcription: "[ˌкорэˈспонд]", ru: "соответствовать", level: 3 },
  { en: "corrupt", transcription: "[кэˈрапт]", ru: "испорченный", level: 3 },
  { en: "critique", transcription: "[криˈтик]", ru: "критиковать", level: 3 },
  { en: "delegate", transcription: "[ˈдэлиˌгейт]", ru: "делегировать", level: 3 },
  { en: "derive", transcription: "[диˈрайв]", ru: "получать", level: 3 },
  { en: "detain", transcription: "[диˈтэйн]", ru: "задерживать", level: 3 },
  { en: "deviate", transcription: "[ˈдивиˌэйт]", ru: "отклоняться", level: 3 },
  { en: "disclose", transcription: "[дисˈклоуз]", ru: "раскрывать", level: 3 },
  { en: "dispute", transcription: "[дисˈпьют]", ru: "спорить", level: 3 },
  { en: "distort", transcription: "[дисˈторт]", ru: "искажать", level: 3 },
  { en: "divert", transcription: "[даɪˈвёрт]", ru: "отвлекать", level: 3 },
  { en: "dwell", transcription: "[дуэл]", ru: "обитать", level: 3 },
  { en: "elicit", transcription: "[иˈлисит]", ru: "вызывать", level: 3 },
  { en: "emerge", transcription: "[иˈмёрдж]", ru: "появляться", level: 3 },
  { en: "emphasize", transcription: "[ˈемфэˌсайз]", ru: "подчеркивать", level: 3 },
  { en: "endeavor", transcription: "[инˈдевэр]", ru: "стремиться", level: 3 },
  { en: "enforce", transcription: "[инˈфорс]", ru: "обеспечивать выполнение", level: 3 },
  { en: "enroll", transcription: "[инˈроул]", ru: "зачислять", level: 3 },
  { en: "entail", transcription: "[инˈтейл]", ru: "влечь за собой", level: 3 },
  { en: "entitle", transcription: "[инˈтайтл]", ru: "давать право", level: 3 },
  { en: "envision", transcription: "[инˈвижн]", ru: "представлять себе", level: 3 },
  { en: "escalate", transcription: "[ˈескэˌлейт]", ru: "обострять", level: 3 },
  { en: "evaluate", transcription: "[иˈвэльюˌэйт]", ru: "оценивать", level: 3 },
  { en: "evoke", transcription: "[иˈвоук]", ru: "вызывать (чувства)", level: 3 },
  { en: "exemplify", transcription: "[игˈземплиˌфай]", ru: "служить примером", level: 3 },
  { en: "exert", transcription: "[игˈзёрт]", ru: "прилагать (усилие)", level: 3 },
  { en: "exploit", transcription: "[эксˈплойт]", ru: "эксплуатировать", level: 3 },
  { en: "facilitate", transcription: "[фэˈсилиˌтейт]", ru: "облегчать", level: 3 },
  { en: "feasible", transcription: "[ˈфизэбл]", ru: "осуществимый", level: 3 },
  { en: "fluctuate", transcription: "[ˈфлакчьюˌэйт]", ru: "колебаться", level: 3 },
  { en: "foresee", transcription: "[форˈси]", ru: "предвидеть", level: 3 },
  { en: "formulate", transcription: "[ˈформьюˌлейт]", ru: "формулировать", level: 3 },
  { en: "foster", transcription: "[ˈфостэр]", ru: "поощрять", level: 3 },
  { en: "generate", transcription: "[ˈдженэˌрейт]", ru: "генерировать", level: 3 },
  { en: "hinder", transcription: "[ˈхиндэр]", ru: "препятствовать", level: 3 },
  { en: "implement", transcription: "[ˈимплэˌмент]", ru: "реализовывать", level: 3 },
  { en: "implication", transcription: "[ˌимплиˈкейшн]", ru: "подразумеваемое", level: 3 },
  { en: "incentive", transcription: "[инˈсентив]", ru: "стимул", level: 3 },
  { en: "incur", transcription: "[инˈкёр]", ru: "нести (расходы)", level: 3 },
  { en: "infer", transcription: "[инˈфёр]", ru: "делать вывод", level: 3 },
  { en: "initiate", transcription: "[иˈнишˌиэйт]", ru: "инициировать", level: 3 },
  { en: "innovate", transcription: "[ˈинноˌвейт]", ru: "инновировать", level: 3 },
  { en: "integrate", transcription: "[ˈинтиˌгрейт]", ru: "интегрировать", level: 3 },
  { en: "interpret", transcription: "[инˈтёрприт]", ru: "интерпретировать", level: 3 },
  { en: "intervene", transcription: "[ˌинтэрˈвин]", ru: "вмешиваться", level: 3 },
  { en: "jeopardize", transcription: "[ˈджепэрˌдайз]", ru: "подвергать опасности", level: 3 },
  { en: "legislate", transcription: "[ˈледжиˌслейт]", ru: "издавать законы", level: 3 },
  { en: "levy", transcription: "[ˈлеви]", ru: "взимать (налог)", level: 3 },
  { en: "mandate", transcription: "[ˈмэнˌдейт]", ru: "мандат", level: 3 },
  { en: "mediate", transcription: "[ˈмидиˌэйт]", ru: "посредничать", level: 3 },
  { en: "mitigate", transcription: "[ˈмитиˌгейт]", ru: "смягчать", level: 3 },
  { en: "monitor", transcription: "[ˈмониˌтор]", ru: "отслеживать", level: 3 },
  { en: "negotiate", transcription: "[ниˈгоушиˌэйт]", ru: "вести переговоры", level: 3 },
  { en: "nullify", transcription: "[ˈналиˌфай]", ru: "аннулировать", level: 3 },
  { en: "oblige", transcription: "[эˈблаɪдж]", ru: "обязывать", level: 3 },
  { en: "perceive", transcription: "[пэрˈсив]", ru: "воспринимать", level: 3 },
  { en: "perpetuate", transcription: "[пэрˈпетьюˌэйт]", ru: "увековечивать", level: 3 },
  { en: "pertain", transcription: "[пэрˈтейн]", ru: "относиться", level: 3 },
  { en: "postulate", transcription: "[ˈпастьюˌлейт]", ru: "постулировать", level: 3 },
  { en: "precede", transcription: "[приˈсид]", ru: "предшествовать", level: 3 },
  { en: "prescribe", transcription: "[приˈскрайб]", ru: "предписывать", level: 3 },
  { en: "prevalent", transcription: "[ˈпревэˌлент]", ru: "преобладающий", level: 3 },
  { en: "procure", transcription: "[проуˈкьюр]", ru: "приобретать", level: 3 },
  { en: "proficient", transcription: "[проуˈфишнт]", ru: "искусный", level: 3 },
  { en: "proliferate", transcription: "[проуˈлифэˌрейт]", ru: "размножаться", level: 3 },
  { en: "propel", transcription: "[проуˈпел]", ru: "двигать вперед", level: 3 },
  { en: "prosecute", transcription: "[ˈпросиˌкьют]", ru: "преследовать в судебном порядке", level: 3 },
  { en: "ratify", transcription: "[ˈрэтиˌфай]", ru: "ратифицировать", level: 3 },
  { en: "reconcile", transcription: "[ˈрекэнˌсайл]", ru: "примирять", level: 3 },
  { en: "reiterate", transcription: "[риˈитэˌрейт]", ru: "повторять", level: 3 },
  { en: "relinquish", transcription: "[риˈлингвиш]", ru: "отказываться", level: 3 },
  { en: "replicate", transcription: "[ˈреплиˌкейт]", ru: "копировать", level: 3 },
  { en: "repudiate", transcription: "[риˈпьют иˌэйт]", ru: "отвергать", level: 3 },
  { en: "reside", transcription: "[риˈзайд]", ru: "проживать", level: 3 },
  { en: "resolve", transcription: "[риˈзолв]", ru: "решать", level: 3 },
  { en: "restrain", transcription: "[риˈстрейн]", ru: "сдерживать", level: 3 },
  { en: "retaliate", transcription: "[риˈтэлиˌэйт]", ru: "отвечать тем же", level: 3 },
  { en: "retract", transcription: "[риˈтракт]", ru: "отзывать", level: 3 },
  { en: "rigorous", transcription: "[ˈригэрэс]", ru: "строгий", level: 3 },
  { en: "scrutinize", transcription: "[ˈскрутинˌайз]", ru: "тщательно изучать", level: 3 },
  { en: "solicit", transcription: "[сэˈлисит]", ru: "ходатайствовать", level: 3 },
  { en: "subordinate", transcription: "[сэˈбординэт]", ru: "подчиненный", level: 3 },
  { en: "subsidize", transcription: "[ˈсабсиˌдайз]", ru: "субсидировать", level: 3 },
  { en: "substantiate", transcription: "[сэбˈстэншиˌэйт]", ru: "обосновывать", level: 3 },
  { en: "supersede", transcription: "[ˌсйупэрˈсид]", ru: "заменять", level: 3 },
  { en: "supplement", transcription: "[ˈсаплэˌмент]", ru: "дополнять", level: 3 },
  { en: "surpass", transcription: "[сэрˈпас]", ru: "превосходить", level: 3 },
  { en: "sustain", transcription: "[сэˈстейн]", ru: "поддерживать", level: 3 },
  { en: "tantamount", transcription: "[ˈтэнтэˌмаунт]", ru: "равнозначный", level: 3 },
  { en: "transcend", transcription: "[трэнˈсенд]", ru: "превосходить", level: 3 },
  { en: "underscore", transcription: "[ˌандэˈскор]", ru: "подчеркивать", level: 3 },
  { en: "undertake", transcription: "[ˌандэˈтейк]", ru: "предпринимать", level: 3 },
  { en: "unilateral", transcription: "[ˌйуниˈлэтэрал]", ru: "односторонний", level: 3 },
  { en: "validate", transcription: "[ˈвэлиˌдейт]", ru: "подтверждать", level: 3 },
  { en: "verify", transcription: "[ˈвериˌфай]", ru: "проверять", level: 3 },
  { en: "viable", transcription: "[ˈвайэбл]", ru: "жизнеспособный", level: 3 },
  { en: "vindicate", transcription: "[ˈвиндиˌкейт]", ru: "оправдывать", level: 3 },
  { en: "vulnerable", transcription: "[ˈвалнэрэбл]", ru: "уязвимый", level: 3 },
  { en: "warrant", transcription: "[ˈворэнт]", ru: "основание", level: 3 },
  { en: "abolish", transcription: "[эˈболиш]", ru: "отменять", level: 3 },
  { en: "adhere", transcription: "[эдˈхир]", ru: "придерживаться", level: 3 },
  { en: "amend", transcription: "[эˈменд]", ru: "вносить поправки", level: 3 },
  { en: "appraisal", transcription: "[эˈпрейзэл]", ru: "оценка", level: 3 },
  { en: "arbitrary", transcription: "[ˈарбиˌтрери]", ru: "произвольный", level: 3 },
  { en: "articulate", transcription: "[арˈтикьюˌлейт]", ru: "четко выражать", level: 3 },
  { en: "ascertain", transcription: "[ˌэсэрˈтейн]", ru: "устанавливать", level: 3 },
  { en: "catalyst", transcription: "[ˈкэтэлист]", ru: "катализатор", level: 3 },
  { en: "coerce", transcription: "[коуˈёрс]", ru: "принуждать", level: 3 },
  { en: "concur", transcription: "[кэнˈкёр]", ru: "соглашаться", level: 3 },
  { en: "confide", transcription: "[кэнˈфайд]", ru: "доверять", level: 3 },
  { en: "confiscate", transcription: "[ˈконфиˌскейт]", ru: "конфисковывать", level: 3 },
  { en: "conjecture", transcription: "[кэнˈджекчэр]", ru: "предположение", level: 3 },
  { en: "conspiracy", transcription: "[кэнˈспирэси]", ru: "заговор", level: 3 },
  { en: "constrain", transcription: "[кэнˈстрейн]", ru: "сдерживать", level: 3 },
  { en: "contingent", transcription: "[кэнˈтинджэнт]", ru: "зависящий", level: 3 },
  { en: "contravene", transcription: "[ˌконтрэˈвин]", ru: "нарушать", level: 3 },
  { en: "corroborate", transcription: "[кэˈроборэйт]", ru: "подтверждать", level: 3 },
  { en: "culminate", transcription: "[ˈкалминˌэйт]", ru: "завершаться", level: 3 },
  { en: "decentralize", transcription: "[диˌсентрэˈлайз]", ru: "децентрализовать", level: 3 },
  { en: "decipher", transcription: "[диˈсайфэр]", ru: "расшифровывать", level: 3 },
  { en: "defer", transcription: "[диˈфёр]", ru: "откладывать", level: 3 },
  { en: "demographic", transcription: "[ˌдемоˈгрэфик]", ru: "демографический", level: 3 },
  { en: "denote", transcription: "[диˈноут]", ru: "обозначать", level: 3 },
  { en: "depict", transcription: "диˈпикт", ru: "изображать", level: 3 },
  { en: "deteriorate", transcription: "[диˈтиэриˌорэйт]", ru: "ухудшаться", level: 3 },
  { en: "devise", transcription: "[диˈвайз]", ru: "разрабатывать", level: 3 },
  { en: "differentiate", transcription: "[ˌдифэˈреншиˌэйт]", ru: "различать", level: 3 },
  { en: "diligent", transcription: "[ˈдилиджэнт]", ru: "прилежный", level: 3 },
  { en: "discrepancy", transcription: "[дисˈкрепенси]", ru: "расхождение", level: 3 },
  { en: "disseminate", transcription: "[диˈсеминˌэйт]", ru: "распространять", level: 3 },
  { en: "dissuade", transcription: "[диˈсвэйд]", ru: "отговаривать", level: 3 },
  { en: "divergence", transcription: "[даɪˈвёрджэнс]", ru: "расхождение", level: 3 },
  { en: "doctrine", transcription: "[ˈдоктрин]", ru: "доктрина", level: 3 },
  { en: "elucidate", transcription: "[иˈлусиˌдейт]", ru: "разъяснять", level: 3 },
  { en: "empirical", transcription: "[имˈпирикэл]", ru: "эмпирический", level: 3 },
  { en: "encompass", transcription: "[инˈкампэс]", ru: "охватывать", level: 3 },
  { en: "exacerbate", transcription: "[игˈзэсэрˌбейт]", ru: "усугублять", level: 3 },
  { en: "expedite", transcription: "[ˈекспиˌдайт]", ru: "ускорять", level: 3 },
  { en: "extrapolate", transcription: "[икˈстрэпэˌлейт]", ru: "экстраполировать", level: 3 },
  { en: "fabricate", transcription: "[ˈфэбриˌкейт]", ru: "фабриковать", level: 3 },
  { en: "formidable", transcription: "[ˈформиˌдэбл]", ru: "грозный", level: 3 },
  { en: "hypothesis", transcription: "[хайˈпафэсис]", ru: "гипотеза", level: 3 },
  { en: "immutable", transcription: "[иˈмьютэбл]", ru: "неизменный", level: 3 },
  { en: "imperative", transcription: "[имˈперэтив]", ru: "императивный", level: 3 },
  { en: "incumbent", transcription: "[инˈкамбэнт]", ru: "действующий", level: 3 },
  { en: "indigenous", transcription: "[инˈдиджэнэс]", ru: "коренной", level: 3 },
  { en: "induce", transcription: "[инˈдьюс]", ru: "вызывать", level: 3 },
  { en: "inevitable", transcription: "[инˈевитэбл]", ru: "неизбежный", level: 3 },
  { en: "inference", transcription: "[ˈинфэрэнс]", ru: "вывод", level: 3 },
  { en: "infringe", transcription: "[инˈфриндж]", ru: "нарушать", level: 3 },
  { en: "inherent", transcription: "[инˈхирэнт]", ru: "присущий", level: 3 },
  { en: "insinuate", transcription: "[инˈсиньюˌэйт]", ru: "намекать", level: 3 },
  { en: "institute", transcription: "[ˈинстиˌтьют]", ru: "учреждать", level: 3 },
  { en: "interject", transcription: "[ˌинтэрˈджект]", ru: "вставлять (замечание)", level: 3 },
  { en: "jurisdiction", transcription: "[ˌджурисˈдикшэн]", ru: "юрисдикция", level: 3 },
  { en: "legitimate", transcription: "[лиˈджитэмэт]", ru: "законный", level: 3 },
  { en: "likewise", transcription: "[ˈлайкˌвайз]", ru: "подобно", level: 3 },
  { en: "lofty", transcription: "[ˈлофти]", ru: "возвышенный", level: 3 },
  { en: "ludicrous", transcription: "[ˈлудиˌкрэс]", ru: "нелепый", level: 3 },
  { en: "magnify", transcription: "[ˈмэгниˌфай]", ru: "увеличивать", level: 3 },
  { en: "meticulous", transcription: "[мэˈтикьюлэс]", ru: "тщательный", level: 3 },
  { en: "multifaceted", transcription: "[ˌмалтиˈфэйсетэд]", ru: "многогранный", level: 3 },
  { en: "nascent", transcription: "[ˈнэсэнт]", ru: "зарождающийся", level: 3 },
  { en: "negligent", transcription: "[ˈнеглиджэнт]", ru: "небрежный", level: 3 },
  { en: "nuance", transcription: "[ˈньюанс]", ru: "нюанс", level: 3 },
  { en: "objective", transcription: "[обˈджектив]", ru: "объективный", level: 3 },
  { en: "omit", transcription: "[оуˈмит]", ru: "опускать", level: 3 },
  { en: "oversee", transcription: "[ˌоувэрˈси]", ru: "наблюдать", level: 3 },
  { en: "paradigm", transcription: "[ˈпэрэˌдаɪм]", ru: "парадигма", level: 3 },
  { en: "paramount", transcription: "[ˈпэрэˌмаунт]", ru: "первостепенный", level: 3 },
  { en: "pervasive", transcription: "[пэрˈвейсив]", ru: "всепроникающий", level: 3 },
  { en: "placate", transcription: "[ˈплэйˌкейт]", ru: "умиротворять", level: 3 },
  { en: "plethora", transcription: "[ˈплефэрэ]", ru: "изобилие", level: 3 },
  { en: "premise", transcription: "[ˈпремис]", ru: "предпосылка", level: 3 },
  { en: "prerogative", transcription: "[приˈрогэтив]", ru: "прерогатива", level: 3 },
  { en: "presumptuous", transcription: "[приˈзамптьюэс]", ru: "самонадеянный", level: 3 },
  { en: "pretext", transcription: "[ˈприˌтекст]", ru: "предлог", level: 3 },
  { en: "prodigious", transcription: "[проуˈдиджэс]", ru: "огромный", level: 3 },
  { en: "promulgate", transcription: "[ˈпромалˌгейт]", ru: "обнародовать", level: 3 },
  { en: "propensity", transcription: "[проуˈпенсити]", ru: "склонность", level: 3 },
  { en: "qualify", transcription: "[ˈкволиˌфай]", ru: "квалифицировать", level: 3 },
  { en: "ramification", transcription: "[ˌрэмифиˈкейшн]", ru: "разветвление", level: 3 },
  { en: "recourse", transcription: "[риˈкорс]", ru: "средство", level: 3 },
  { en: "refute", transcription: "[риˈфьют]", ru: "опровергать", level: 3 },
  { en: "relegate", transcription: "[ˈрелиˌгейт]", ru: "перемещать", level: 3 },
  { en: "renege", transcription: "[риˈниг]", ru: "отказываться от обещания", level: 3 },
  { en: "reproach", transcription: "[риˈпроуч]", ru: "упрекать", level: 3 },
  { en: "resilient", transcription: "[риˈзильент]", ru: "устойчивый", level: 3 },
  { en: "resonate", transcription: "[ˈрезэнˌэйт]", ru: "отзываться", level: 3 },
  { en: "safeguard", transcription: "[ˈсэйфˌгард]", ru: "защищать", level: 3 },
  { en: "stagnate", transcription: "[ˈстэгиˌнейт]", ru: "застаиваться", level: 3 },
  { en: "stipulate", transcription: "[ˈстипьютˌлейт]", ru: "оговаривать", level: 3 },
  { en: "subsequent", transcription: "[ˈсабсиˌкуэнт]", ru: "последующий", level: 3 },
  { en: "succinct", transcription: "[сэкˈсинкт]", ru: "краткий", level: 3 },
  { en: "superfluous", transcription: "[сйуˈпёрфлюэс]", ru: "излишний", level: 3 },
  { en: "surmise", transcription: "[сэрˈмайз]", ru: "предполагать", level: 3 },
  { en: "tangible", transcription: "[ˈтэнджэбл]", ru: "ощутимый", level: 3 },
  { en: "tenuous", transcription: "[ˈтеньюэс]", ru: "тонкий (о связи)", level: 3 },
  { en: "transient", transcription: "[ˈтрэнзиэнт]", ru: "мимолетный", level: 3 },
  { en: "ubiquitous", transcription: "[йуˈбиквитэс]", ru: "повсеместный", level: 3 },
  { en: "unwavering", transcription: "[анˈвейвэрин]", ru: "непоколебимый", level: 3 },
  { en: "usurp", transcription: "[йуˈзёрп]", ru: "узурпировать", level: 3 },
  { en: "vacillate", transcription: "[ˈвэсиˌлейт]", ru: "колебаться", level: 3 },
  { en: "venerate", transcription: "[ˈвенэˌрейт]", ru: "почитать", level: 3 },
  { en: "vicarious", transcription: "[виˈкэриэс]", ru: "опосредованный", level: 3 },
  { en: "vociferous", transcription: "[воуˈсифэрэс]", ru: "голосистый", level: 3 },
  { en: "wane", transcription: "[вейн]", ru: "убывать", level: 3 },
  { en: "wary", transcription: "[ˈвэри]", ru: "осторожный", level: 3 },
  { en: "zealous", transcription: "[ˈзелэс]", ru: "усердный", level: 3 },
  { en: "admire", transcription: "[əˈdmaɪər]", ru: "восхищаться", level: 3 },
  { en: "anxious", transcription: "[ˈæŋkʃəs]", ru: "тревожный", level: 3 },
  { en: "authentic", transcription: "[ɔːˈθɛntɪk]", ru: "подлинный", level: 3 },
  { en: "baffled", transcription: "[ˈbæfld]", ru: "озадаченный", level: 3 },
  { en: "bond", transcription: "[bɒnd]", ru: "связь", level: 3 },
  { en: "compassion", transcription: "[kəmˈpæʃən]", ru: "сострадание", level: 3 },
  { en: "content", transcription: "[kənˈtɛnt]", ru: "довольный", level: 3 },
  { en: "curiosity", transcription: "[ˌkjʊəriˈɒsəti]", ru: "любопытство", level: 3 },
  { en: "devoted", transcription: "[dɪˈvoʊtɪd]", ru: "преданный", level: 3 },
  { en: "disappointed", transcription: "[ˌdɪsəˈpɔɪntɪd]", ru: "разочарованный", level: 3 },
  { en: "eager", transcription: "[ˈiːɡər]", ru: "нетерпеливый", level: 3 },
  { en: "empathy", transcription: "[ˈɛmpəθi]", ru: "сочувствие", level: 3 },
  { en: "enthusiastic", transcription: "[ɪnˌθuːziˈæstɪk]", ru: "восторженный", level: 3 },
  { en: "frustrated", transcription: "[frʌˈstreɪtɪd]", ru: "расстроенный", level: 3 },
  { en: "grateful", transcription: "[ˈɡreɪtfʊl]", ru: "благодарный", level: 3 },
  { en: "grief", transcription: "[ɡriːf]", ru: "горе", level: 3 },
  { en: "hesitate", transcription: "[ˈhɛzɪteɪt]", ru: "сомневаться", level: 3 },
  { en: "humble", transcription: "[ˈhʌmbəl]", ru: "скромный", level: 3 },
  { en: "inspired", transcription: "[ɪnˈspaɪərd]", ru: "вдохновленный", level: 3 },
  { en: "jealous", transcription: "[ˈdʒɛləs]", ru: "завистливый", level: 3 },
  { en: "joyful", transcription: "[ˈdʒɔɪfʊl]", ru: "радостный", level: 3 },
  { en: "lonely", transcription: "[ˈloʊnli]", ru: "одинокий", level: 3 },
  { en: "loyal", transcription: "[ˈlɔɪəl]", ru: "верный", level: 3 },
  { en: "nervous", transcription: "[ˈnɜːrvəs]", ru: "нервный", level: 3 },
  { en: "optimistic", transcription: "[ˌɒptɪˈmɪstɪk]", ru: "оптимистичный", level: 3 },
  { en: "overwhelmed", transcription: "[ˌoʊvərˈwɛlmd]", ru: "перегруженный", level: 3 },
  { en: "peaceful", transcription: "[ˈpiːsfəl]", ru: "спокойный", level: 3 },
  { en: "proud", transcription: "[praʊd]", ru: "гордый", level: 3 },
  { en: "regret", transcription: "[rɪˈɡrɛt]", ru: "сожаление", level: 3 },
  { en: "relieved", transcription: "[rɪˈliːvd]", ru: "облегченный", level: 3 },
  { en: "resentful", transcription: "[rɪˈzɛntfʊl]", ru: "обиженный", level: 3 },
  { en: "satisfied", transcription: "[ˈsætɪsfaɪd]", ru: "удовлетворенный", level: 3 },
  { en: "shy", transcription: "[ʃaɪ]", ru: "застенчивый", level: 3 },
  { en: "skeptical", transcription: "[ˈskɛptɪkəl]", ru: "скептический", level: 3 },
  { en: "sympathy", transcription: "[ˈsɪmpəθi]", ru: "сочувствие", level: 3 },
  { en: "tender", transcription: "[ˈtɛndər]", ru: "нежный", level: 3 },
  { en: "thoughtful", transcription: "[ˈθɔːtfʊl]", ru: "вдумчивый", level: 3 },
  { en: "thrilled", transcription: "[θrɪld]", ru: "в восторге", level: 3 },
  { en: "tolerant", transcription: "[ˈtɒlərənt]", ru: "толерантный", level: 3 },
  { en: "upset", transcription: "[ʌpˈsɛt]", ru: "расстроенный", level: 3 },
  { en: "witty", transcription: "[ˈwɪti]", ru: "остроумный", level: 3 },
  { en: "adore", transcription: "[əˈdɔːr]", ru: "обожать", level: 3 },
  { en: "blissful", transcription: "[ˈblɪsfʊl]", ru: "блаженный", level: 3 },
  { en: "conflicted", transcription: "[kənˈflɪktɪd]", ru: "противоречивый", level: 3 },
  { en: "delighted", transcription: "[dɪˈlaɪtɪd]", ru: "восхищенный", level: 3 },
  { en: "elated", transcription: "[ɪˈleɪtɪd]", ru: "ликующий", level: 3 },
  { en: "euphoric", transcription: "[juːˈfɔːrɪk]", ru: "эйфорический", level: 3 },
  { en: "giddy", transcription: "[ˈɡɪdi]", ru: "головокружительный", level: 3 },
  { en: "hypnosis", transcription: "[hɪpˈnoʊsɪs]", ru: "гипноз", level: 3 },
  { en: "intuition", transcription: "[ˌɪntuˈɪʃən]", ru: "интуиция", level: 3 },
  { en: "meditation", transcription: "[ˌmɛdɪˈteɪʃən]", ru: "медитация", level: 3 },
  { en: "mindfulness", transcription: "[ˈmaɪndfʊlnəs]", ru: "осознанность", level: 3 },
  { en: "perception", transcription: "[pərˈsɛpʃən]", ru: "восприятие", level: 3 },
  { en: "prejudice", transcription: "[ˈprɛdʒədɪs]", ru: "предубеждение", level: 3 },
  { en: "self-esteem", transcription: "[ˌsɛlf ɪˈstiːm]", ru: "самооценка", level: 3 },
  { en: "subconscious", transcription: "[ˌsʌbˈkɒnʃəs]", ru: "подсознание", level: 3 },
  { en: "therapy", transcription: "[ˈθɛrəpi]", ru: "терапия", level: 3 },
  { en: "well-being", transcription: "[ˌwɛl ˈbiːɪŋ]", ru: "благополучие", level: 3 },
  { en: "abstain", transcription: "[əbˈsteɪn]", ru: "воздерживаться", level: 3 },
  { en: "alleviate", transcription: "[əˈliːvieɪt]", ru: "облегчать", level: 3 },
  { en: "bias", transcription: "[ˈbaɪəs]", ru: "предвзятость", level: 3 },
  { en: "cognitive", transcription: "[ˈkɒɡnɪtɪv]", ru: "когнитивный", level: 3 },
  { en: "coping", transcription: "[ˈkoʊpɪŋ]", ru: "совладание", level: 3 },
  { en: "detachment", transcription: "[dɪˈtætʃmənt]", ru: "отстраненность", level: 3 },
  { en: "disparity", transcription: "[dɪˈspærəti]", ru: "несоответствие", level: 3 },
  { en: "embrace", transcription: "[ɪmˈbreɪs]", ru: "объятие", level: 3 },
  { en: "hindrance", transcription: "[ˈhɪndrəns]", ru: "помеха", level: 3 },
  { en: "imply", transcription: "[ɪmˈplaɪ]", ru: "подразумевать", level: 3 },
  { en: "innate", transcription: "[ɪˈneɪt]", ru: "врожденный", level: 3 },
  { en: "intrinsic", transcription: "[ɪnˈtrɪnsɪk]", ru: "внутренний", level: 3 },
  { en: "nurture", transcription: "[ˈnɜːrtʃər]", ru: "воспитывать", level: 3 },
  { en: "overcome", transcription: "[ˌoʊvərˈkʌm]", ru: "преодолевать", level: 3 },
  { en: "solitude", transcription: "[ˈsɒlɪtuːd]", ru: "одиночество", level: 3 },
  { en: "tolerate", transcription: "[ˈtɒləreɪt]", ru: "терпеть", level: 3 },
  { en: "unwind", transcription: "[ʌnˈwaɪnd]", ru: "расслабиться", level: 3 },
  { en: "vivid", transcription: "[ˈvɪvɪd]", ru: "яркий", level: 3 },
  { en: "ardent", transcription: "[ˈɑːrdənt]", ru: "пылкий", level: 3 },
  { en: "cherish", transcription: "[ˈtʃɛrɪʃ]", ru: "лелеять", level: 3 },
  { en: "cordial", transcription: "[ˈkɔːrdʒəl]", ru: "сердечный", level: 3 },
  { en: "discord", transcription: "[ˈdɪskɔːrd]", ru: "разногласие", level: 3 },
  { en: "estranged", transcription: "[ɪˈstreɪndʒd]", ru: "отчужденный", level: 3 },
  { en: "harmonious", transcription: "[hɑːrˈmoʊniəs]", ru: "гармоничный", level: 3 },
  { en: "interact", transcription: "[ˌɪntərˈækt]", ru: "взаимодействовать", level: 3 },
  { en: "kinship", transcription: "[ˈkɪnʃɪp]", ru: "родство", level: 3 },
  { en: "rapport", transcription: "[ræˈpɔːr]", ru: "взаимопонимание", level: 3 },
  { en: "solidarity", transcription: "[ˌsɒlɪˈdærəti]", ru: "солидарность", level: 3 },
  { en: "socialize", transcription: "[ˈsoʊʃəlaɪz]", ru: "общаться", level: 3 },
  { en: "unity", transcription: "[ˈjuːnəti]", ru: "единство", level: 3 },
  { en: "vicinity", transcription: "[vɪˈsɪnəti]", ru: "окрестности", level: 3 },
  { en: "allegiance", transcription: "[əˈliːdʒəns]", ru: "верность", level: 3 },
  { en: "communal", transcription: "[kəˈmjuːnəl]", ru: "общинный", level: 3 },
  { en: "consensus", transcription: "[kənˈsɛnsəs]", ru: "консенсус", level: 3 },
  { en: "custom", transcription: "[ˈkʌstəm]", ru: "обычай", level: 3 },
  { en: "diverse", transcription: "[daɪˈvɜːrs]", ru: "разнообразный", level: 3 },
  { en: "heritage", transcription: "[ˈhɛrɪtɪdʒ]", ru: "наследие", level: 3 },
  { en: "ideology", transcription: "[ˌaɪdiˈɒlədʒi]", ru: "идеология", level: 3 },
  { en: "norm", transcription: "[nɔːrm]", ru: "норма", level: 3 },
  { en: "ritual", transcription: "[ˈrɪtʃuəl]", ru: "ритуал", level: 3 },
  { en: "taboo", transcription: "[təˈbuː]", ru: "табу", level: 3 },
  { en: "tradition", transcription: "[trəˈdɪʃən]", ru: "традиция", level: 3 },
  { en: "assimilation", transcription: "[əˌsɪməˈleɪʃən]", ru: "ассимиляция", level: 3 },
  { en: "chronicle", transcription: "[ˈkrɒnɪkl]", ru: "хроника", level: 3 },
  { en: "dialect", transcription: "[ˈdaɪəlɛkt]", ru: "диалект", level: 3 },
  { en: "folklore", transcription: "[ˈfoʊklɔːr]", ru: "фольклор", level: 3 },
  { en: "gastronomy", transcription: "[ɡæˈstrɒnəmi]", ru: "гастрономия", level: 3 },
  { en: "legacy", transcription: "[ˈlɛɡəsi]", ru: "наследие", level: 3 },
  { en: "mythology", transcription: "[mɪˈθɒlədʒi]", ru: "мифология", level: 3 },
  { en: "secular", transcription: "[ˈsɛkjələr]", ru: "светский", level: 3 },
  { en: "sociology", transcription: "[ˌsoʊʃiˈɒlədʒi]", ru: "социология", level: 3 },
  { en: "symbolism", transcription: "[ˈsɪmbəlɪzəm]", ru: "символика", level: 3 },
  { en: "values", transcription: "[ˈvæljuːz]", ru: "ценности", level: 3 },
  { en: "academic", transcription: "[ˌækəˈdɛmɪk]", ru: "академический", level: 3 },
  { en: "curriculum", transcription: "[kəˈrɪkjʊləm]", ru: "учебный план", level: 3 },
  { en: "diploma", transcription: "[dɪˈploʊmə]", ru: "диплом", level: 3 },
  { en: "essay", transcription: "[ˈɛseɪ]", ru: "эссе", level: 3 },
  { en: "literacy", transcription: "[ˈlɪtərəsi]", ru: "грамотность", level: 3 },
  { en: "mentor", transcription: "[ˈmɛntɔːr]", ru: "наставник", level: 3 },
  { en: "pedagogy", transcription: "[ˈpɛdəɡɒdʒi]", ru: "педагогика", level: 3 },
  { en: "scholarship", transcription: "[ˈskɒlərʃɪp]", ru: "стипендия", level: 3 },
  { en: "semester", transcription: "[sɪˈmɛstər]", ru: "семестр", level: 3 },
  { en: "syllabus", transcription: "[ˈsɪləbəs]", ru: "учебный план", level: 3 },
  { en: "tuition", transcription: "[tuˈɪʃən]", ru: "плата за обучение", level: 3 },
  { en: "vocational", transcription: "[voʊˈkeɪʃənəl]", ru: "профессиональный", level: 3 },
  { en: "apprenticeship", transcription: "[əˈprɛntɪʃɪp]", ru: "ученичество", level: 3 },
  { en: "assessment", transcription: "[əˈsɛsmənt]", ru: "оценка", level: 3 },
  { en: "compulsory", transcription: "[kəmˈpʌlsəri]", ru: "обязательный", level: 3 },
  { en: "didactic", transcription: "[daɪˈdæktɪk]", ru: "дидактический", level: 3 },
  { en: "extracurricular", transcription: "[ˌɛkstrəkəˈrɪkjʊlər]", ru: "внеклассный", level: 3 },
  { en: "homeroom", transcription: "[ˈhoʊmruːm]", ru: "классная комната", level: 3 },
  { en: "matriculate", transcription: "[məˈtrɪkjʊleɪt]", ru: "поступать в университет", level: 3 },
  { en: "omniscient", transcription: "[ɒmˈnɪʃənt]", ru: "всезнающий", level: 3 },
  { en: "prodigy", transcription: "[ˈprɒdɪdʒi]", ru: "вундеркинд", level: 3 },
  { en: "remedial", transcription: "[rɪˈmiːdiəl]", ru: "коррекционный", level: 3 },
  { en: "seminar", transcription: "[ˈsɛmɪnɑːr]", ru: "семинар", level: 3 },
  { en: "thesis", transcription: "[ˈθiːsɪs]", ru: "диссертация", level: 3 },
  { en: "broadcaster", transcription: "[ˈbrɔːdkæstər]", ru: "диктор", level: 3 },
  { en: "caption", transcription: "[ˈkæpʃən]", ru: "подпись", level: 3 },
  { en: "columnist", transcription: "[ˈkɒləmnɪst]", ru: "обозреватель", level: 3 },
  { en: "editorial", transcription: "[ˌɛdɪˈtɔːriəl]", ru: "редакционная статья", level: 3 },
  { en: "expose", transcription: "[ɪkˈspoʊz]", ru: "разоблачать", level: 3 },
  { en: "headline", transcription: "[ˈhɛdlaɪn]", ru: "заголовок", level: 3 },
  { en: "journalist", transcription: "[ˈdʒɜːrnəlɪst]", ru: "журналист", level: 3 },
  { en: "media", transcription: "[ˈmiːdiə]", ru: "средства массовой информации", level: 3 },
  { en: "propaganda", transcription: "[ˌprɒpəˈɡændə]", ru: "пропаганда", level: 3 },
  { en: "reporter", transcription: "[rɪˈpɔːrtər]", ru: "репортер", level: 3 },
  { en: "social media", transcription: "[ˈsoʊʃəl ˈmiːdiə]", ru: "социальные сети", level: 3 },
  { en: "tabloid", transcription: "[ˈtæblɔɪd]", ru: "таблоид", level: 3 },
  { en: "viral", transcription: "[ˈvaɪrəl]", ru: "вирусный", level: 3 },
  { en: "advertisement", transcription: "[ˌædvərˈtaɪzmənt]", ru: "реклама", level: 3 },
  { en: "blog", transcription: "[blɒɡ]", ru: "блог", level: 3 },
  { en: "cable", transcription: "[ˈkeɪbəl]", ru: "кабель", level: 3 },
  { en: "documentary", transcription: "[ˌdɒkjʊˈmɛntəri]", ru: "документальный фильм", level: 3 },
  { en: "fictional", transcription: "[ˈfɪkʃənl]", ru: "вымышленный", level: 3 },
  { en: "interviewer", transcription: "[ˈɪntərvjuːər]", ru: "интервьюер", level: 3 },
  { en: "lecture", transcription: "[ˈlɛktʃər]", ru: "лекция", level: 3 },
  { en: "magazine", transcription: "[ˌmæɡəˈziːn]", ru: "журнал", level: 3 },
  { en: "podcast", transcription: "[ˈpɒdkæst]", ru: "подкаст", level: 3 },
  { en: "publication", transcription: "[ˌpʌblɪˈkeɪʃən]", ru: "публикация", level: 3 },
  { en: "ratings", transcription: "[ˈreɪtɪŋz]", ru: "рейтинги", level: 3 },
  { en: "sensationalism", transcription: "[sɛnˈseɪʃənəlɪzəm]", ru: "сенсационализм", level: 3 },
  { en: "syndicate", transcription: "[ˈsɪndɪkeɪt]", ru: "синдикат", level: 3 },
  { en: "telecast", transcription: "[ˈtɛlɪkɑːst]", ru: "телепередача", level: 3 },
  { en: "circulation", transcription: "[ˌsɜːrkjʊˈleɪʃən]", ru: "тираж", level: 3 },
  { en: "footage", transcription: "[ˈfʊtɪdʒ]", ru: "видеоматериал", level: 3 },
  { en: "infotainment", transcription: "[ˌɪnfoʊˈteɪnmənt]", ru: "информационно-развлекательная программа", level: 3 },
  { en: "op-ed", transcription: "[ˌɒpˈɛd]", ru: "разворот с мнениями", level: 3 },
  { en: "retraction", transcription: "[rɪˈtrækʃən]", ru: "отзыв", level: 3 },
  { en: "scoop", transcription: "[skuːp]", ru: "сенсация", level: 3 },
  { en: "spin", transcription: "[spɪn]", ru: "вращение (информации)", level: 3 },
  { en: "soundbite", transcription: "[ˈsaʊndbaɪt]", ru: "звуковой фрагмент", level: 3 },
  { en: "vlog", transcription: "[vlɒɡ]", ru: "видеоблог", level: 3 },
  { en: "archive", transcription: "[ˈɑːrkaɪv]", ru: "архив", level: 3 },
  { en: "broadsheet", transcription: "[ˈbrɔːdʃiːt]", ru: "широкоформатная газета", level: 3 },
  { en: "digital native", transcription: "[ˈdɪdʒɪtl ˈneɪtɪv]", ru: "цифровое поколение", level: 3 },
  { en: "e-zine", transcription: "[ˈiːziːn]", ru: "электронный журнал", level: 3 },
  { en: "gatekeeper", transcription: "[ˈɡeɪtkiːpər]", ru: "привратник", level: 3 },
  { en: "hyperlink", transcription: "[ˈhaɪpərlɪŋk]", ru: "гиперссылка", level: 3 },
  { en: "interactive", transcription: "[ˌɪntərˈæktɪv]", ru: "интерактивный", level: 3 },
  { en: "newswire", transcription: "[ˈnjuːzwaɪər]", ru: "лента новостей", level: 3 },
  { en: "paywall", transcription: "[ˈpeɪwɔːl]", ru: "платный доступ", level: 3 },
  { en: "press release", transcription: "[ˈprɛs rɪˌliːs]", ru: "пресс-релиз", level: 3 },
  { en: "real-time", transcription: "[ˈriːltaɪm]", ru: "в реальном времени", level: 3 },
  { en: "snippet", transcription: "[ˈsnɪpɪt]", ru: "фрагмент", level: 3 },
  { en: "webcast", transcription: "[ˈwɛbkɑːst]", ru: "веб-трансляция", level: 3 },
  { en: "backpack", transcription: "[ˈbækpæk]", ru: "рюкзак", level: 3 },
  { en: "boarding pass", transcription: "[ˈbɔːrdɪŋ pæs]", ru: "посадочный талон", level: 3 },
  { en: "destination", transcription: "[ˌdɛstɪˈneɪʃən]", ru: "пункт назначения", level: 3 },
  { en: "excursion", transcription: "[ɪkˈskɜːrʒən]", ru: "экскурсия", level: 3 },
  { en: "itinerary", transcription: "[aɪˈtɪnərɛri]", ru: "маршрут", level: 3 },
  { en: "luggage", transcription: "[ˈlʌɡɪdʒ]", ru: "багаж", level: 3 },
  { en: "passport", transcription: "[ˈpæspɔːrt]", ru: "паспорт", level: 3 },
  { en: "souvenir", transcription: "[ˌsuːvəˈnɪər]", ru: "сувенир", level: 3 },
  { en: "tourist", transcription: "[ˈtʊrɪst]", ru: "турист", level: 3 },
  { en: "visa", transcription: "[ˈviːzə]", ru: "виза", level: 3 },
  { en: "adventure", transcription: "[ədˈvɛntʃər]", ru: "приключение", level: 3 },
  { en: "booking", transcription: "[ˈbʊkɪŋ]", ru: "бронирование", level: 3 },
  { en: "brochure", transcription: "[broʊˈʃʊər]", ru: "брошюра", level: 3 },
  { en: "cruise", transcription: "[kruːz]", ru: "круиз", level: 3 },
  { en: "currency exchange", transcription: "[ˈkʌrənsi ɪksˈtʃeɪndʒ]", ru: "обмен валюты", level: 3 },
  { en: "expedition", transcription: "[ˌɛkspəˈdɪʃən]", ru: "экспедиция", level: 3 },
  { en: "guidance", transcription: "[ˈɡaɪdəns]", ru: "руководство", level: 3 },
  { en: "hostel", transcription: "[ˈhɒstl]", ru: "хостел", level: 3 },
  { en: "jet lag", transcription: "[ˈdʒɛt læɡ]", ru: "смена часовых поясов", level: 3 },
  { en: "motel", transcription: "[moʊˈtɛl]", ru: "мотель", level: 3 },
  { en: "reservation", transcription: "[ˌrɛzərˈveɪʃən]", ru: "бронь", level: 3 },
  { en: "safari", transcription: "[səˈfɑːri]", ru: "сафари", level: 3 },
  { en: "sightseeing", transcription: "[ˈsaɪtsiːɪŋ]", ru: "осмотр достопримечательностей", level: 3 },
  { en: "trekking", transcription: "[ˈtrɛkɪŋ]", ru: "поход", level: 3 },
  { en: "vacation", transcription: "[veɪˈkeɪʃən]", ru: "отпуск", level: 3 },
  { en: "accommodation", transcription: "[əˌkɒməˈdeɪʃən]", ru: "размещение", level: 3 },
  { en: "airfare", transcription: "[ˈɛrˌfɛər]", ru: "стоимость авиабилета", level: 3 },
  { en: "customs", transcription: "[ˈkʌstəmz]", ru: "таможня", level: 3 },
  { en: "departure", transcription: "[dɪˈpɑːrtʃər]", ru: "отправление", level: 3 },
  { en: "emigrant", transcription: "[ˈɛmɪɡrənt]", ru: "эмигрант", level: 3 },
  { en: "ferry", transcription: "[ˈfɛri]", ru: "паром", level: 3 },
  { en: "immigrant", transcription: "[ˈɪmɪɡrənt]", ru: "иммигрант", level: 3 },
  { en: "layover", transcription: "[ˈleɪˌoʊvər]", ru: "пересадка", level: 3 },
  { en: "pedestrian", transcription: "[pɪˈdɛstriən]", ru: "пешеход", level: 3 },
  { en: "pilgrimage", transcription: "[ˈpɪlɡrɪmɪdʒ]", ru: "паломничество", level: 3 },
  { en: "route", transcription: "[ruːt]", ru: "маршрут", level: 3 },
  { en: "transit", transcription: "[ˈtrænsɪt]", ru: "транзит", level: 3 },
  { en: "commute", transcription: "[kəˈmjuːt]", ru: "ежедневная поездка", level: 3 },
  { en: "detour", transcription: "[ˈdiːtʊər]", ru: "объезд", level: 3 },
  { en: "hike", transcription: "[haɪk]", ru: "пеший поход", level: 3 },
  { en: "lodging", transcription: "[ˈlɒdʒɪŋ]", ru: "жилье", level: 3 },
  { en: "nomad", transcription: "[ˈnoʊmæd]", ru: "кочевник", level: 3 },
  { en: "stowaway", transcription: "[ˈstoʊəweɪ]", ru: "безбилетный пассажир", level: 3 },
  { en: "delicious", transcription: "[дəˈлɪʃəs]", ru: "вкусный", level: 3 },
  { en: "savory", transcription: "[ˈseɪvəri]", ru: "пикантный", level: 3 },
  { en: "spicy", transcription: "[ˈspaɪsi]", ru: "острый", level: 3 },
  { en: "sweet", transcription: "[swit]", ru: "сладкий", level: 3 },
  { en: "bitter", transcription: "[ˈbɪtər]", ru: "горький", level: 3 },
  { en: "sour", transcription: "[ˈsaʊ.ər]", ru: "кислый", level: 3 },
  { en: "refreshing", transcription: "[rɪˈfrɛʃɪŋ]", ru: "освежающий", level: 3 },
  { en: "appetizer", transcription: "[ˈæpɪtaɪzər]", ru: "закуска", level: 3 },
  { en: "dessert", transcription: "[dɪˈzɜrt]", ru: "десерт", level: 3 },
  { en: "main course", transcription: "[meɪn kɔrs]", ru: "основное блюдо", level: 3 },
  { en: "beverage", transcription: "[ˈbɛvərɪdʒ]", ru: "напиток", level: 3 },
  { en: "cuisine", transcription: "[kwɪˈzin]", ru: "кухня", level: 3 },
  { en: "ingredient", transcription: "[ɪnˈɡridiənt]", ru: "ингредиент", level: 3 },
  { en: "recipe", transcription: "[ˈrɛsɪpi]", ru: "рецепт", level: 3 },
  { en: "stir", transcription: "[stɜr]", ru: "перемешивать", level: 3 },
  { en: "chop", transcription: "[ʧɒp]", ru: "рубить", level: 3 },
  { en: "slice", transcription: "[slaɪs]", ru: "нарезать ломтиками", level: 3 },
  { en: "grill", transcription: "[ɡrɪl]", ru: "жарить на гриле", level: 3 },
  { en: "bake", transcription: "[beɪk]", ru: "печь", level: 3 },
  { en: "roast", transcription: "[roʊst]", ru: "жарить (в духовке)", level: 3 },
  { en: "fry", transcription: "[fraɪ]", ru: "жарить", level: 3 },
  { en: "boil", transcription: "[bɔɪl]", ru: "варить", level: 3 },
  { en: "simmer", transcription: "[ˈsɪmər]", ru: "томить", level: 3 },
  { en: "steam", transcription: "[stim]", ru: "готовить на пару", level: 3 },
  { en: "marinate", transcription: "[ˈmærɪneɪt]", ru: "мариновать", level: 3 },
  { en: "whisk", transcription: "[wɪsk]", ru: "взбивать", level: 3 },
  { en: "knead", transcription: "[nid]", ru: "месить", level: 3 },
  { en: "garnish", transcription: "[ˈɡɑrnɪʃ]", ru: "украшать", level: 3 },
  { en: "serve", transcription: "[sɜrv]", ru: "подавать", level: 3 },
  { en: "utensil", transcription: "[juˈtɛnsɪl]", ru: "кухонная утварь", level: 3 },
  { en: "pan", transcription: "[pæn]", ru: "сковорода", level: 3 },
  { en: "pot", transcription: "[pɒt]", ru: "кастрюля", level: 3 },
  { en: "kettle", transcription: "[ˈkɛtl]", ru: "чайник", level: 3 },
  { en: "oven", transcription: "[ˈʌvən]", ru: "духовка", level: 3 },
  { en: "microwave", transcription: "[ˈmaɪkroʊweɪv]", ru: "микроволновая печь", level: 3 },
  { en: "blender", transcription: "[ˈblɛndər]", ru: "блендер", level: 3 },
  { en: "mixer", transcription: "[ˈmɪksər]", ru: "миксер", level: 3 },
  { en: "toaster", transcription: "[ˈtoʊstər]", ru: "тостер", level: 3 },

  // Level 4 - Upper Intermediate
  { en: "mortgage", transcription: "[ˈморгидж]", ru: "ипотека", level: 4 },
  { en: "negotiate", transcription: "[ниˈгоушиэйт]", ru: "вести переговоры", level: 4 },
  { en: "leverage", transcription: "[ˈлэвэридж]", ru: "рычаг", level: 4 },
  { en: "dividend", transcription: "[ˈдивидэнд]", ru: "дивиденд", level: 4 },
  { en: "compound", transcription: "[ˈкомпаунд]", ru: "сложный процент", level: 4 },
  { en: "diligent", transcription: "[ˈдилиджэнт]", ru: "усердный", level: 4 },
  { en: "efficient", transcription: "[иˈфишэнт]", ru: "эффективный", level: 4 },
  { en: "obstacle", transcription: "[ˈобстэкл]", ru: "препятствие", level: 4 },
  { en: "venture", transcription: "[ˈвэнчэр]", ru: "предприятие", level: 4 },
  { en: "ambition", transcription: "[эмˈбишн]", ru: "амбиция", level: 4 },
  { en: "portfolio", transcription: "[портˈфоулиоу]", ru: "портфель", level: 4 },
  { en: "guarantee", transcription: "[гэрэнˈти]", ru: "гарантия", level: 4 },
  { en: "inventory", transcription: "[ˈинвэнтори]", ru: "инвентарь", level: 4 },
  { en: "liability", transcription: "[лайэˈбилити]", ru: "обязательство", level: 4 },
  { en: "insurance", transcription: "[инˈшурэнс]", ru: "страховка", level: 4 },
  { en: "acknowledge", transcription: "[экˈнолидж]", ru: "признавать", level: 4 },
  { en: "accumulate", transcription: "[эˈкьюмьюлэйт]", ru: "накапливать", level: 4 },
  { en: "accompany", transcription: "[эˈкампэни]", ru: "сопровождать", level: 4 },
  { en: "accomplish", transcription: "[эˈкомплиш]", ru: "выполнять", level: 4 },
  { en: "anticipate", transcription: "[энˈтисипэйт]", ru: "предвидеть", level: 4 },
  { en: "appreciate", transcription: "[эˈпришиэйт]", ru: "ценить", level: 4 },
  { en: "circumstance", transcription: "[ˈсёркэмстэнс]", ru: "обстоятельство", level: 4 },
  { en: "collaborate", transcription: "[кэˈлэбэрэйт]", ru: "сотрудничать", level: 4 },
  { en: "compensate", transcription: "[ˈкомпэнсэйт]", ru: "компенсировать", level: 4 },
  { en: "comprehensive", transcription: "[комприˈхэнсив]", ru: "всесторонний", level: 4 },
  { en: "concentrate", transcription: "[ˈконсэнтрэйт]", ru: "концентрировать", level: 4 },
  { en: "consequently", transcription: "[ˈконсиквэнтли]", ru: "следовательно", level: 4 },
  { en: "contemporary", transcription: "[кэнˈтэмпэрэри]", ru: "современный", level: 4 },
  { en: "controversy", transcription: "[ˈконтрэвёрси]", ru: "полемика", level: 4 },
  { en: "demonstrate", transcription: "[ˈдэмэнстрэйт]", ru: "демонстрировать", level: 4 },
  { en: "distinguish", transcription: "[дисˈтингвиш]", ru: "различать", level: 4 },
  { en: "eliminate", transcription: "[иˈлиминэйт]", ru: "устранять", level: 4 },
  { en: "emphasize", transcription: "[ˈэмфэсайз]", ru: "подчёркивать", level: 4 },
  { en: "encounter", transcription: "[инˈкаунтэр]", ru: "столкнуться", level: 4 },
  { en: "enormous", transcription: "[иˈнормэс]", ru: "огромный", level: 4 },
  { en: "exaggerate", transcription: "[игˈзэджэрэйт]", ru: "преувеличивать", level: 4 },
  { en: "fascinating", transcription: "[ˈфэсинэйтинг]", ru: "увлекательный", level: 4 },
  { en: "fundamental", transcription: "[фандэˈмэнтл]", ru: "фундаментальный", level: 4 },
  { en: "hesitate", transcription: "[ˈхэзитэйт]", ru: "колебаться", level: 4 },
  { en: "hypothesis", transcription: "[хайˈпосэсис]", ru: "гипотеза", level: 4 },
  { en: "illustrate", transcription: "[ˈилэстрэйт]", ru: "иллюстрировать", level: 4 },
  { en: "implication", transcription: "[импликˈэйшн]", ru: "подтекст", level: 4 },
  { en: "inevitable", transcription: "[инˈэвитэбл]", ru: "неизбежный", level: 4 },
  { en: "initiative", transcription: "[иˈнишэтив]", ru: "инициатива", level: 4 },
  { en: "innovative", transcription: "[ˈинэвэйтив]", ru: "инновационный", level: 4 },
  { en: "investigate", transcription: "[инˈвэстигэйт]", ru: "расследовать", level: 4 },
  { en: "legitimate", transcription: "[лиˈджитимэт]", ru: "законный", level: 4 },
  { en: "manipulate", transcription: "[мэˈнипьюлэйт]", ru: "манипулировать", level: 4 },
  { en: "manufacture", transcription: "[мэньюˈфэкчэр]", ru: "производить", level: 4 },
  { en: "negotiate", transcription: "[ниˈгоушиэйт]", ru: "договариваться", level: 4 },
  { en: "obligation", transcription: "[облиˈгэйшн]", ru: "обязательство", level: 4 },
  { en: "participate", transcription: "[парˈтисипэйт]", ru: "участвовать", level: 4 },
  { en: "perspective", transcription: "[пэрˈспэктив]", ru: "перспектива", level: 4 },
  { en: "phenomenon", transcription: "[фиˈноминэн]", ru: "феномен", level: 4 },
  { en: "predominant", transcription: "[приˈдоминэнт]", ru: "преобладающий", level: 4 },
  { en: "preliminary", transcription: "[приˈлиминэри]", ru: "предварительный", level: 4 },
  { en: "privilege", transcription: "[ˈпривилидж]", ru: "привилегия", level: 4 },
  { en: "prominent", transcription: "[ˈпроминэнт]", ru: "выдающийся", level: 4 },
  { en: "proportion", transcription: "[прэˈпоршн]", ru: "пропорция", level: 4 },
  { en: "reluctant", transcription: "[риˈлактэнт]", ru: "неохотный", level: 4 },
  { en: "reputation", transcription: "[рэпьюˈтэйшн]", ru: "репутация", level: 4 },
  { en: "resignation", transcription: "[рэзигˈнэйшн]", ru: "отставка", level: 4 },
  { en: "significant", transcription: "[сигˈнификэнт]", ru: "значимый", level: 4 },
  { en: "sophisticated", transcription: "[сэˈфистикэйтид]", ru: "утончённый", level: 4 },
  { en: "substantial", transcription: "[сэбˈстэншэл]", ru: "существенный", level: 4 },
  { en: "supplement", transcription: "[ˈсаплимэнт]", ru: "дополнение", level: 4 },
  { en: "surveillance", transcription: "[сёрˈвэйлэнс]", ru: "наблюдение", level: 4 },
  { en: "sympathy", transcription: "[ˈсимпэси]", ru: "сочувствие", level: 4 },
  { en: "tremendous", transcription: "[триˈмэндэс]", ru: "огромный", level: 4 },
  { en: "ultimately", transcription: "[ˈалтимэтли]", ru: "в конечном итоге", level: 4 },
  { en: "unprecedented", transcription: "[анˈпрэсидэнтид]", ru: "беспрецедентный", level: 4 },
  { en: "vulnerable", transcription: "[ˈвалнэрэбл]", ru: "уязвимый", level: 4 },
  { en: "widespread", transcription: "[ˈуайдспрэд]", ru: "широко распространённый", level: 4 },
  { en: "withdrawal", transcription: "[уисˈдроэл]", ru: "снятие", level: 4 },
  { en: "worthwhile", transcription: "[уёрсˈуайл]", ru: "стоящий", level: 4 },
  { en: "abundance", transcription: "[эˈбандэнс]", ru: "изобилие", level: 4 },
  { en: "acquisition", transcription: "[эквиˈзишн]", ru: "приобретение", level: 4 },
  { en: "adequate", transcription: "[ˈэдиквэт]", ru: "адекватный", level: 4 },
  { en: "advocate", transcription: "[ˈэдвэкэт]", ru: "защитник", level: 4 },
  { en: "aggregate", transcription: "[ˈэгригэт]", ru: "совокупный", level: 4 },
  { en: "allocate", transcription: "[ˈэлэкэйт]", ru: "распределять", level: 4 },
  { en: "ambiguous", transcription: "[эмˈбигьюэс]", ru: "двусмысленный", level: 4 },
  { en: "anonymous", transcription: "[эˈнонимэс]", ru: "анонимный", level: 4 },
  { en: "apparatus", transcription: "[эпэˈрэйтэс]", ru: "аппарат", level: 4 },
  { en: "arbitrary", transcription: "[ˈарбитрэри]", ru: "произвольный", level: 4 },
  { en: "authentic", transcription: "[оˈсэнтик]", ru: "подлинный", level: 4 },
  { en: "bureaucracy", transcription: "[бьюˈрокрэси]", ru: "бюрократия", level: 4 },
  { en: "commodity", transcription: "[кэˈмодити]", ru: "товар", level: 4 },
  { en: "compatible", transcription: "[кэмˈпэтэбл]", ru: "совместимый", level: 4 },

  // Level 5 - Advanced
  { en: "endeavor", transcription: "[инˈдэвэр]", ru: "стремление", level: 5 },
  { en: "flourish", transcription: "[ˈфлариш]", ru: "процветать", level: 5 },
  { en: "thrive", transcription: "[срайв]", ru: "преуспевать", level: 5 },
  { en: "fortune", transcription: "[ˈфорчун]", ru: "состояние", level: 5 },
  { en: "wealth", transcription: "[уэлс]", ru: "богатство", level: 5 },
  { en: "wisdom", transcription: "[ˈуиздэм]", ru: "мудрость", level: 5 },
  { en: "deadline", transcription: "[ˈдэдлайн]", ru: "крайний срок", level: 5 },
  { en: "economy", transcription: "[иˈконэми]", ru: "экономика", level: 5 },
  { en: "purpose", transcription: "[ˈпёрпэс]", ru: "цель", level: 5 },
  { en: "prosperity", transcription: "[просˈпэрити]", ru: "процветание", level: 5 },
  { en: "resilience", transcription: "[риˈзилиэнс]", ru: "устойчивость", level: 5 },
  { en: "autonomous", transcription: "[оˈтонэмэс]", ru: "автономный", level: 5 },
  { en: "entrepreneur", transcription: "[онтрэпрэˈнёр]", ru: "предприниматель", level: 5 },
  { en: "sustainable", transcription: "[сэˈстэйнэбл]", ru: "устойчивый", level: 5 },
  { en: "ambiguity", transcription: "[эмбиˈгьюити]", ru: "неоднозначность", level: 5 },
  { en: "benevolent", transcription: "[биˈнэвэлэнт]", ru: "благожелательный", level: 5 },
  { en: "catastrophe", transcription: "[кэˈтэстрэфи]", ru: "катастрофа", level: 5 },
  { en: "coherent", transcription: "[коуˈхирэнт]", ru: "связный", level: 5 },
  { en: "commensurate", transcription: "[кэˈмэншэрэт]", ru: "соразмерный", level: 5 },
  { en: "compelling", transcription: "[кэмˈпэлинг]", ru: "убедительный", level: 5 },
  { en: "concession", transcription: "[кэнˈсэшн]", ru: "уступка", level: 5 },
  { en: "conducive", transcription: "[кэнˈдьюсив]", ru: "способствующий", level: 5 },
  { en: "consolidate", transcription: "[кэнˈсолидэйт]", ru: "укреплять", level: 5 },
  { en: "contemplate", transcription: "[ˈконтэмплэйт]", ru: "созерцать", level: 5 },
  { en: "contingency", transcription: "[кэнˈтинджэнси]", ru: "непредвиденное", level: 5 },
  { en: "corroborate", transcription: "[кэˈробэрэйт]", ru: "подтверждать", level: 5 },
  { en: "culminate", transcription: "[ˈкалминэйт]", ru: "достигать кульминации", level: 5 },
  { en: "deficiency", transcription: "[диˈфишэнси]", ru: "дефицит", level: 5 },
  { en: "deliberate", transcription: "[диˈлибэрэт]", ru: "умышленный", level: 5 },
  { en: "deteriorate", transcription: "[диˈтириэрэйт]", ru: "ухудшаться", level: 5 },
  { en: "discrepancy", transcription: "[дисˈкрэпэнси]", ru: "расхождение", level: 5 },
  { en: "discretion", transcription: "[дисˈкрэшн]", ru: "усмотрение", level: 5 },
  { en: "disposition", transcription: "[диспэˈзишн]", ru: "расположение", level: 5 },
  { en: "disseminate", transcription: "[диˈсэминэйт]", ru: "распространять", level: 5 },
  { en: "elaborate", transcription: "[иˈлэбэрэт]", ru: "детальный", level: 5 },
  { en: "elicit", transcription: "[иˈлисит]", ru: "вызывать", level: 5 },
  { en: "eloquent", transcription: "[ˈэлэквэнт]", ru: "красноречивый", level: 5 },
  { en: "encompass", transcription: "[инˈкампэс]", ru: "охватывать", level: 5 },
  { en: "endorse", transcription: "[инˈдорс]", ru: "одобрять", level: 5 },
  { en: "epitome", transcription: "[иˈпитэми]", ru: "воплощение", level: 5 },
  { en: "equitable", transcription: "[ˈэквитэбл]", ru: "справедливый", level: 5 },
  { en: "erroneous", transcription: "[иˈроуниэс]", ru: "ошибочный", level: 5 },
  { en: "exacerbate", transcription: "[игˈзэсэрбэйт]", ru: "обострять", level: 5 },
  { en: "exemplify", transcription: "[игˈзэмплифай]", ru: "иллюстрировать", level: 5 },
  { en: "expedite", transcription: "[ˈэкспидайт]", ru: "ускорять", level: 5 },
  { en: "feasible", transcription: "[ˈфизэбл]", ru: "осуществимый", level: 5 },
  { en: "formidable", transcription: "[ˈформидэбл]", ru: "грозный", level: 5 },
  { en: "gratitude", transcription: "[ˈгрэтитьюд]", ru: "благодарность", level: 5 },
  { en: "gregarious", transcription: "[гриˈгэриэс]", ru: "общительный", level: 5 },
  { en: "hierarchy", transcription: "[ˈхайэрарки]", ru: "иерархия", level: 5 },
  { en: "impeccable", transcription: "[имˈпэкэбл]", ru: "безупречный", level: 5 },
  { en: "imperative", transcription: "[имˈпэрэтив]", ru: "императив", level: 5 },
  { en: "inadvertent", transcription: "[инэдˈвёртэнт]", ru: "непреднамеренный", level: 5 },
  { en: "indispensable", transcription: "[индисˈпэнсэбл]", ru: "незаменимый", level: 5 },
  { en: "infrastructure", transcription: "[ˈинфрэстракчэр]", ru: "инфраструктура", level: 5 },
  { en: "inherent", transcription: "[инˈхирэнт]", ru: "присущий", level: 5 },
  { en: "jurisdiction", transcription: "[джурисˈдикшн]", ru: "юрисдикция", level: 5 },
  { en: "lucrative", transcription: "[ˈлукрэтив]", ru: "прибыльный", level: 5 },
  { en: "meticulous", transcription: "[миˈтикьюлэс]", ru: "скрупулёзный", level: 5 },
  { en: "mitigate", transcription: "[ˈмитигэйт]", ru: "смягчать", level: 5 },
  { en: "nuance", transcription: "[ˈньюанс]", ru: "нюанс", level: 5 },
  { en: "obsolete", transcription: "[ˈобсэлит]", ru: "устаревший", level: 5 },
  { en: "paradigm", transcription: "[ˈпэрэдайм]", ru: "парадигма", level: 5 },
  { en: "paramount", transcription: "[ˈпэрэмаунт]", ru: "первостепенный", level: 5 },
  { en: "perpetuate", transcription: "[пёрˈпэчуэйт]", ru: "увековечивать", level: 5 },
  { en: "pragmatic", transcription: "[прэгˈмэтик]", ru: "прагматичный", level: 5 },
  { en: "precarious", transcription: "[приˈкэриэс]", ru: "ненадёжный", level: 5 },
  { en: "precedent", transcription: "[ˈпрэсидэнт]", ru: "прецедент", level: 5 },
  { en: "profound", transcription: "[прэˈфаунд]", ru: "глубокий", level: 5 },
  { en: "proliferate", transcription: "[прэˈлифэрэйт]", ru: "размножаться", level: 5 },
  { en: "propensity", transcription: "[прэˈпэнсити]", ru: "склонность", level: 5 },
  { en: "reconcile", transcription: "[ˈрэкэнсайл]", ru: "примирять", level: 5 },
  { en: "redundant", transcription: "[риˈдандэнт]", ru: "избыточный", level: 5 },
  { en: "repercussion", transcription: "[рипэрˈкашн]", ru: "последствие", level: 5 },
  { en: "scrutinize", transcription: "[ˈскрутинайз]", ru: "тщательно изучать", level: 5 },
  { en: "spontaneous", transcription: "[спонˈтэйниэс]", ru: "спонтанный", level: 5 },
  { en: "stipulate", transcription: "[ˈстипьюлэйт]", ru: "оговаривать", level: 5 },
  { en: "stringent", transcription: "[ˈстринджэнт]", ru: "строгий", level: 5 },
  { en: "superfluous", transcription: "[суˈпёрфлуэс]", ru: "излишний", level: 5 },
  { en: "tangible", transcription: "[ˈтэнджэбл]", ru: "ощутимый", level: 5 },
  { en: "tenacious", transcription: "[тиˈнэйшэс]", ru: "упорный", level: 5 },
  { en: "ubiquitous", transcription: "[юˈбиквитэс]", ru: "вездесущий", level: 5 },
  { en: "unilateral", transcription: "[юниˈлэтэрэл]", ru: "односторонний", level: 5 },
  { en: "versatile", transcription: "[ˈвёрсэтайл]", ru: "универсальный", level: 5 },
  { en: "vindicate", transcription: "[ˈвиндикэйт]", ru: "оправдывать", level: 5 },
  { en: "volatile", transcription: "[ˈволэтайл]", ru: "нестабильный", level: 5 },
  { en: "warranted", transcription: "[ˈуорэнтид]", ru: "оправданный", level: 5 },

  // Level 6 - Mastery
  { en: "aberration", transcription: "[эбэˈрэйшн]", ru: "отклонение", level: 6 },
  { en: "abscond", transcription: "[эбˈсконд]", ru: "скрываться", level: 6 },
  { en: "accolade", transcription: "[ˈэкэлэйд]", ru: "награда", level: 6 },
  { en: "acrimony", transcription: "[ˈэкримоуни]", ru: "ожесточённость", level: 6 },
  { en: "admonish", transcription: "[эдˈмониш]", ru: "предостерегать", level: 6 },
  { en: "adversity", transcription: "[эдˈвёрсити]", ru: "невзгоды", level: 6 },
  { en: "affinity", transcription: "[эˈфинити]", ru: "близость", level: 6 },
  { en: "alleviate", transcription: "[эˈливиэйт]", ru: "облегчать", level: 6 },
  { en: "amalgamate", transcription: "[эˈмэлгэмэйт]", ru: "объединять", level: 6 },
  { en: "ameliorate", transcription: "[эˈмилиэрэйт]", ru: "улучшать", level: 6 },
  { en: "anomaly", transcription: "[эˈномэли]", ru: "аномалия", level: 6 },
  { en: "antithesis", transcription: "[энˈтисэсис]", ru: "антитеза", level: 6 },
  { en: "apprehend", transcription: "[эприˈхэнд]", ru: "задерживать", level: 6 },
  { en: "auspicious", transcription: "[осˈпишэс]", ru: "благоприятный", level: 6 },
  { en: "belligerent", transcription: "[биˈлиджэрэнт]", ru: "враждебный", level: 6 },
  { en: "cacophony", transcription: "[кэˈкофэни]", ru: "какофония", level: 6 },
  { en: "capitulate", transcription: "[кэˈпичулэйт]", ru: "капитулировать", level: 6 },
  { en: "clandestine", transcription: "[клэнˈдэстин]", ru: "тайный", level: 6 },
  { en: "coalesce", transcription: "[коуэˈлэс]", ru: "сливаться", level: 6 },
  { en: "cognizant", transcription: "[ˈкогнизэнт]", ru: "осведомлённый", level: 6 },
  { en: "complacent", transcription: "[кэмˈплэйсэнт]", ru: "самодовольный", level: 6 },
  { en: "concomitant", transcription: "[конˈкомитэнт]", ru: "сопутствующий", level: 6 },
  { en: "confiscate", transcription: "[ˈконфискэйт]", ru: "конфисковать", level: 6 },
  { en: "consternation", transcription: "[констэрˈнэйшн]", ru: "замешательство", level: 6 },
  { en: "contentious", transcription: "[кэнˈтэншэс]", ru: "спорный", level: 6 },
  { en: "conundrum", transcription: "[кэˈнандрэм]", ru: "головоломка", level: 6 },
  { en: "delineate", transcription: "[диˈлиниэйт]", ru: "очертить", level: 6 },
  { en: "denigrate", transcription: "[ˈдэнигрэйт]", ru: "очернять", level: 6 },
  { en: "dichotomy", transcription: "[дайˈкотэми]", ru: "дихотомия", level: 6 },
  { en: "dilapidated", transcription: "[диˈлэпидэйтид]", ru: "ветхий", level: 6 },
  { en: "disparate", transcription: "[ˈдиспэрэт]", ru: "несоизмеримый", level: 6 },
  { en: "ebullient", transcription: "[иˈбулиэнт]", ru: "восторженный", level: 6 },
  { en: "efficacy", transcription: "[ˈэфикэси]", ru: "действенность", level: 6 },
  { en: "egregious", transcription: "[иˈгриджэс]", ru: "вопиющий", level: 6 },
  { en: "elucidate", transcription: "[иˈлюсидэйт]", ru: "разъяснять", level: 6 },
  { en: "emanate", transcription: "[ˈэмэнэйт]", ru: "исходить", level: 6 },
  { en: "enervate", transcription: "[ˈэнэрвэйт]", ru: "ослаблять", level: 6 },
  { en: "enigmatic", transcription: "[энигˈмэтик]", ru: "загадочный", level: 6 },
  { en: "ephemeral", transcription: "[иˈфэмэрэл]", ru: "мимолётный", level: 6 },
  { en: "esoteric", transcription: "[эсэˈтэрик]", ru: "эзотерический", level: 6 },
  { en: "exonerate", transcription: "[игˈзонэрэйт]", ru: "оправдать", level: 6 },
  { en: "extraneous", transcription: "[иксˈтрэйниэс]", ru: "посторонний", level: 6 },
  { en: "facetious", transcription: "[фэˈсишэс]", ru: "шутливый", level: 6 },
  { en: "fallacious", transcription: "[фэˈлэйшэс]", ru: "ошибочный", level: 6 },
  { en: "fastidious", transcription: "[фэˈстидиэс]", ru: "привередливый", level: 6 },
  { en: "gratuitous", transcription: "[грэˈтьюитэс]", ru: "безвозмездный", level: 6 },
  { en: "harbinger", transcription: "[ˈхарбинджэр]", ru: "предвестник", level: 6 },
  { en: "idiosyncrasy", transcription: "[идиэˈсинкрэси]", ru: "идиосинкразия", level: 6 },
  { en: "ignominious", transcription: "[игнэˈминиэс]", ru: "позорный", level: 6 },
  { en: "immutable", transcription: "[иˈмьютэбл]", ru: "неизменный", level: 6 },
  { en: "impervious", transcription: "[имˈпёрвиэс]", ru: "невосприимчивый", level: 6 },
  { en: "incorrigible", transcription: "[инˈкориджэбл]", ru: "неисправимый", level: 6 },
  { en: "indelible", transcription: "[инˈдэлибл]", ru: "неизгладимый", level: 6 },
  { en: "ineffable", transcription: "[инˈэфэбл]", ru: "невыразимый", level: 6 },
  { en: "inscrutable", transcription: "[инˈскрутэбл]", ru: "непостижимый", level: 6 },
  { en: "intransigent", transcription: "[инˈтрэнсиджэнт]", ru: "непреклонный", level: 6 },
  { en: "juxtapose", transcription: "[ˈджакстэпоуз]", ru: "сопоставлять", level: 6 },
  { en: "magnanimous", transcription: "[мэгˈнэнимэс]", ru: "великодушный", level: 6 },
  { en: "malfeasance", transcription: "[мэлˈфизэнс]", ru: "правонарушение", level: 6 },
  { en: "nefarious", transcription: "[ниˈфэриэс]", ru: "гнусный", level: 6 },
  { en: "obfuscate", transcription: "[ˈобфаскэйт]", ru: "запутывать", level: 6 },
  { en: "obsequious", transcription: "[эбˈсиквиэс]", ru: "подобострастный", level: 6 },
  { en: "onerous", transcription: "[ˈонэрэс]", ru: "обременительный", level: 6 },
  { en: "opulence", transcription: "[ˈопьюлэнс]", ru: "роскошь", level: 6 },
  { en: "ostensible", transcription: "[осˈтэнсэбл]", ru: "мнимый", level: 6 },
  { en: "panacea", transcription: "[пэнэˈсиэ]", ru: "панацея", level: 6 },
  { en: "perfunctory", transcription: "[пэрˈфанктэри]", ru: "формальный", level: 6 },
  { en: "pernicious", transcription: "[пэрˈнишэс]", ru: "пагубный", level: 6 },
  { en: "perspicacious", transcription: "[пёрспиˈкэйшэс]", ru: "проницательный", level: 6 },
  { en: "pertinacious", transcription: "[пёртиˈнэйшэс]", ru: "упорный", level: 6 },
  { en: "plethora", transcription: "[ˈплэсэрэ]", ru: "изобилие", level: 6 },
  { en: "prescient", transcription: "[ˈпрэшэнт]", ru: "предвидящий", level: 6 },
  { en: "prevaricate", transcription: "[приˈвэрикэйт]", ru: "уклоняться", level: 6 },
  { en: "propitiate", transcription: "[прэˈпишиэйт]", ru: "умилостивить", level: 6 },
  { en: "quintessential", transcription: "[квинтиˈсэншэл]", ru: "типичный", level: 6 },
  { en: "recalcitrant", transcription: "[риˈкэлситрэнт]", ru: "непокорный", level: 6 },
  { en: "relinquish", transcription: "[риˈлинквиш]", ru: "отказываться", level: 6 },
  { en: "reprehensible", transcription: "[рэприˈхэнсэбл]", ru: "предосудительный", level: 6 },
  { en: "sagacious", transcription: "[сэˈгэйшэс]", ru: "проницательный", level: 6 },
  { en: "sanguine", transcription: "[ˈсэнгвин]", ru: "оптимистичный", level: 6 },
  { en: "surreptitious", transcription: "[сарэпˈтишэс]", ru: "тайный", level: 6 },
  { en: "trepidation", transcription: "[трэпиˈдэйшн]", ru: "трепет", level: 6 },
  { en: "untenable", transcription: "[анˈтэнэбл]", ru: "несостоятельный", level: 6 },
  { en: "vicissitude", transcription: "[виˈсиситьюд]", ru: "превратность", level: 6 },
  { en: "zealous", transcription: "[ˈзэлэс]", ru: "ревностный", level: 6 },
  { en: "acumen", transcription: "[ˈэкьюмэн]", ru: "проницательность", level: 6 },
  { en: "assuage", transcription: "[эˈсуэйдж]", ru: "утолять", level: 6 },
  { en: "chicanery", transcription: "[шиˈкэйнэри]", ru: "крючкотворство", level: 6 },
  { en: "circumspect", transcription: "[ˈсёркэмспэкт]", ru: "осмотрительный", level: 6 },
  { en: "colloquial", transcription: "[кэˈлоуквиэл]", ru: "разговорный", level: 6 },
  { en: "duplicity", transcription: "[дьюˈплисити]", ru: "двуличность", level: 6 },
  { en: "excoriate", transcription: "[иксˈкориэйт]", ru: "осуждать", level: 6 },
  { en: "grandiloquent", transcription: "[грэнˈдилэквэнт]", ru: "напыщенный", level: 6 },
  { en: "impetuous", transcription: "[имˈпэчуэс]", ru: "порывистый", level: 6 },
  { en: "inchoate", transcription: "[инˈкоуэйт]", ru: "зачаточный", level: 6 },
  { en: "laconic", transcription: "[лэˈконик]", ru: "лаконичный", level: 6 },
  { en: "loquacious", transcription: "[лоуˈквэйшэс]", ru: "болтливый", level: 6 },
];

const BATCH_SIZE = 10;

const TO_BE_LESSON = {
  title: "Глагол TO BE",
  titleEn: "Verb TO BE",
  sections: [
    {
      heading: "🟢 Настоящее время (Present Simple)",
      headingEn: "🟢 Present Simple",
      explanation: "Глагол TO BE в настоящем времени означает «быть, являться, находиться». Он меняется в зависимости от того, о ком мы говорим. Запомните всего 3 формы: AM, IS, ARE.",
      explanationEn: "The verb TO BE in Present Simple means 'to be, to exist, to be located'. It changes depending on the subject. Just remember 3 forms: AM, IS, ARE.",
      rule: "I → am | He/She/It → is | You/We/They → are",
      ruleEn: "I → am | He/She/It → is | You/We/They → are",
      rows: [
        { pronoun: "I", form: "am", example: "I am happy.", exampleRu: "Я счастлив(а).", tip: "I — всегда с AM", tipEn: "I — always with AM" },
        { pronoun: "You", form: "are", example: "You are smart.", exampleRu: "Ты умный.", tip: "You — всегда с ARE (даже если один человек)", tipEn: "You — always with ARE (even for one person)" },
        { pronoun: "He", form: "is", example: "He is a student.", exampleRu: "Он студент.", tip: "He/She/It — всегда с IS", tipEn: "He/She/It — always with IS" },
        { pronoun: "She", form: "is", example: "She is a teacher.", exampleRu: "Она учительница.", tip: "", tipEn: "" },
        { pronoun: "It", form: "is", example: "It is cold today.", exampleRu: "Сегодня холодно.", tip: "It — для погоды, времени, животных", tipEn: "It — for weather, time, animals" },
        { pronoun: "We", form: "are", example: "We are friends.", exampleRu: "Мы друзья.", tip: "We/They — всегда с ARE", tipEn: "We/They — always with ARE" },
        { pronoun: "They", form: "are", example: "They are here.", exampleRu: "Они здесь.", tip: "", tipEn: "" },
      ],
    },
    {
      heading: "🔵 Прошедшее время (Past Simple)",
      headingEn: "🔵 Past Simple",
      explanation: "В прошедшем времени глагол TO BE имеет только 2 формы: WAS и WERE. WAS — для единственного числа (я, он, она, оно), WERE — для множественного (вы, мы, они).",
      explanationEn: "In Past Simple, TO BE has only 2 forms: WAS and WERE. WAS — for singular (I, he, she, it), WERE — for plural (you, we, they).",
      rule: "I/He/She/It → was | You/We/They → were",
      ruleEn: "I/He/She/It → was | You/We/They → were",
      rows: [
        { pronoun: "I", form: "was", example: "I was tired yesterday.", exampleRu: "Я устал(а) вчера.", tip: "I — единственное исключение: WAS, не WERE", tipEn: "I — the only exception: WAS, not WERE" },
        { pronoun: "He/She/It", form: "was", example: "She was at home.", exampleRu: "Она была дома.", tip: "Один человек/предмет → WAS", tipEn: "One person/thing → WAS" },
        { pronoun: "You", form: "were", example: "You were right.", exampleRu: "Ты был(а) прав(а).", tip: "You — всегда WERE (даже один человек)", tipEn: "You — always WERE (even one person)" },
        { pronoun: "We", form: "were", example: "We were happy.", exampleRu: "Мы были счастливы.", tip: "Много людей → WERE", tipEn: "Multiple people → WERE" },
        { pronoun: "They", form: "were", example: "They were late.", exampleRu: "Они опоздали.", tip: "", tipEn: "" },
      ],
    },
    {
      heading: "🔴 Отрицание (Negative)",
      headingEn: "🔴 Negative",
      explanation: "Чтобы сделать отрицание, просто добавьте NOT после глагола TO BE. Это самое простое правило! В разговорной речи часто используют сокращения: isn't, aren't, wasn't, weren't.",
      explanationEn: "To make a negative sentence, simply add NOT after the verb TO BE. This is the simplest rule! In spoken English, contractions are common: isn't, aren't, wasn't, weren't.",
      rule: "am/is/are/was/were + NOT",
      ruleEn: "am/is/are/was/were + NOT",
      rows: [
        { pronoun: "I", form: "am not", example: "I am not sad. (I'm not sad.)", exampleRu: "Я не грустный.", tip: "⚠️ Нет сокращения amn't! Только I'm not", tipEn: "⚠️ No contraction amn't! Only I'm not" },
        { pronoun: "He/She/It", form: "is not (isn't)", example: "He isn't here.", exampleRu: "Его нет здесь.", tip: "is not = isn't — одно и то же", tipEn: "is not = isn't — same meaning" },
        { pronoun: "You/We/They", form: "are not (aren't)", example: "We aren't ready.", exampleRu: "Мы не готовы.", tip: "are not = aren't", tipEn: "are not = aren't" },
        { pronoun: "I/He/She/It", form: "was not (wasn't)", example: "It wasn't easy.", exampleRu: "Это было нелегко.", tip: "Прошедшее: was not = wasn't", tipEn: "Past: was not = wasn't" },
        { pronoun: "You/We/They", form: "were not (weren't)", example: "They weren't happy.", exampleRu: "Они не были счастливы.", tip: "Прошедшее: were not = weren't", tipEn: "Past: were not = weren't" },
      ],
    },
    {
      heading: "❓ Вопросы (Questions)",
      headingEn: "❓ Questions",
      explanation: "Чтобы задать вопрос, просто поставьте глагол TO BE ПЕРЕД подлежащим. Не нужны вспомогательные слова — просто переставьте слова местами!",
      explanationEn: "To ask a question, simply put the verb TO BE BEFORE the subject. No auxiliary words needed — just swap the word order!",
      rule: "Am/Is/Are/Was/Were + подлежащее + ...?",
      ruleEn: "Am/Is/Are/Was/Were + subject + ...?",
      rows: [
        { pronoun: "Am I...?", form: "", example: "Am I late?", exampleRu: "Я опоздал?", tip: "Утверждение: I am → Вопрос: Am I?", tipEn: "Statement: I am → Question: Am I?" },
        { pronoun: "Is he/she/it...?", form: "", example: "Is she a doctor?", exampleRu: "Она доктор?", tip: "She is → Is she?", tipEn: "She is → Is she?" },
        { pronoun: "Are you/we/they...?", form: "", example: "Are you ready?", exampleRu: "Ты готов?", tip: "You are → Are you?", tipEn: "You are → Are you?" },
        { pronoun: "Was I/he/she/it...?", form: "", example: "Was it good?", exampleRu: "Было хорошо?", tip: "It was → Was it?", tipEn: "It was → Was it?" },
        { pronoun: "Were you/we/they...?", form: "", example: "Were they at school?", exampleRu: "Они были в школе?", tip: "They were → Were they?", tipEn: "They were → Were they?" },
      ],
    },
    {
      heading: "🟡 Будущее время (Future Simple)",
      headingEn: "🟡 Future Simple",
      explanation: "В будущем времени TO BE используется с помощью WILL. Форма одна для всех: will be. Отрицание: will not be (won't be). Вопрос: Will + подлежащее + be?",
      explanationEn: "In Future Simple, TO BE uses WILL. One form for everyone: will be. Negative: will not be (won't be). Question: Will + subject + be?",
      rule: "I/You/He/She/It/We/They + will be",
      ruleEn: "I/You/He/She/It/We/They + will be",
      rows: [
        { pronoun: "I/You/He/She/We/They", form: "will be", example: "I will be there tomorrow.", exampleRu: "Я буду там завтра.", tip: "Одна форма для ВСЕХ! Просто will be", tipEn: "One form for ALL! Just will be" },
        { pronoun: "Отрицание", form: "will not be (won't be)", example: "She won't be late.", exampleRu: "Она не опоздает.", tip: "will not = won't", tipEn: "will not = won't" },
        { pronoun: "Вопрос", form: "Will ... be?", example: "Will you be home?", exampleRu: "Ты будешь дома?", tip: "Will + подлежащее + be", tipEn: "Will + subject + be" },
      ],
    },
  ],
};

interface ExamQuestion {
  word: Word;
  options: string[];
  correctIndex: number;
}

function generateExamQuestions(batchWords: Word[], allWords: Word[], level: number): ExamQuestion[] {
  const questionCount = Math.min(level * 5, batchWords.length + 10);
  
  // Include words from previous levels for review
  const previousLevelWords = allWords.filter(w => w.level < level);
  const reviewCount = Math.min(Math.floor(questionCount * 0.3), previousLevelWords.length);
  const currentCount = questionCount - reviewCount;
  
  const currentShuffled = [...batchWords].sort(() => Math.random() - 0.5).slice(0, currentCount);
  const reviewShuffled = [...previousLevelWords].sort(() => Math.random() - 0.5).slice(0, reviewCount);
  
  const selectedWords = [...currentShuffled, ...reviewShuffled].sort(() => Math.random() - 0.5);
  const usedRu = new Set<string>();
  
  return selectedWords.filter(word => {
    if (usedRu.has(word.ru)) return false;
    usedRu.add(word.ru);
    return true;
  }).slice(0, questionCount).map(word => {
    const wrongOptions = allWords
      .filter(w => w.ru !== word.ru)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map(w => w.ru);
    const options = [...wrongOptions, word.ru].sort(() => Math.random() - 0.5);
    return {
      word,
      options,
      correctIndex: options.indexOf(word.ru),
    };
  });
}

const WORD_EXAMPLES: Record<string, { en: string; ru: string; transcription: string }> = {
  // Level 1
  yes: { en: "Yes, I agree with you.", ru: "Да, я согласен с тобой.", transcription: "Йес, ай эгри́ виз ю" },
  no: { en: "No, thank you.", ru: "Нет, спасибо.", transcription: "Но́у, сэ́нк ю" },
  hello: { en: "Hello, how are you?", ru: "Привет, как дела?", transcription: "Хэло́у, ха́у ар ю" },
  goodbye: { en: "Goodbye, see you tomorrow!", ru: "До свидания, увидимся завтра!", transcription: "Гудба́й, си ю тумо́роу" },
  thank: { en: "I want to thank you for your help.", ru: "Я хочу поблагодарить тебя за помощь.", transcription: "Ай уо́нт ту сэ́нк ю фор ёр хэ́лп" },
  please: { en: "Please, open the door.", ru: "Пожалуйста, откройте дверь.", transcription: "Пли́з, о́упэн зэ до́р" },
  sorry: { en: "I'm sorry for being late.", ru: "Извините за опоздание.", transcription: "Айм со́ри фор би́ин лэ́йт" },
  good: { en: "This is a good book.", ru: "Это хорошая книга.", transcription: "Зис из э гу́д бук" },
  bad: { en: "The weather is bad today.", ru: "Погода сегодня плохая.", transcription: "Зэ уэ́зэр из бэ́д тудэ́й" },
  big: { en: "They live in a big house.", ru: "Они живут в большом доме.", transcription: "Зэ́й лив ин э биг ха́ус" },
  small: { en: "She has a small dog.", ru: "У неё маленькая собака.", transcription: "Ши хэ́з э смо́л дог" },
  time: { en: "What time is it now?", ru: "Который сейчас час?", transcription: "Уо́т тайм из ит на́у" },
  money: { en: "He needs more money.", ru: "Ему нужно больше денег.", transcription: "Хи ни́дз мор ма́ни" },
  work: { en: "I go to work every day.", ru: "Я хожу на работу каждый день.", transcription: "Ай го́у ту уо́рк э́ври дэ́й" },
  help: { en: "Can you help me, please?", ru: "Можете мне помочь, пожалуйста?", transcription: "Кэн ю хэ́лп ми, пли́з" },
  need: { en: "I need a glass of water.", ru: "Мне нужен стакан воды.", transcription: "Ай ни́д э гла́с ов уо́тэр" },
  want: { en: "I want to learn English.", ru: "Я хочу учить английский.", transcription: "Ай уо́нт ту лёрн и́нглиш" },
  have: { en: "I have two brothers.", ru: "У меня два брата.", transcription: "Ай хэ́в ту бра́зэрз" },
  make: { en: "She can make a cake.", ru: "Она умеет делать торт.", transcription: "Ши кэ́н мэ́йк э кэ́йк" },
  go: { en: "Let's go to the park.", ru: "Пойдём в парк.", transcription: "Лэтс го́у ту зэ парк" },
  come: { en: "Come here, please.", ru: "Подойди сюда, пожалуйста.", transcription: "Кам хи́р, пли́з" },
  see: { en: "I can see the mountains.", ru: "Я вижу горы.", transcription: "Ай кэ́н си зэ ма́унтинз" },
  know: { en: "I know the answer.", ru: "Я знаю ответ.", transcription: "Ай но́у зэ а́нсэр" },
  think: { en: "I think it's a great idea.", ru: "Я думаю, это отличная идея.", transcription: "Ай си́нк итс э грэ́йт айди́э" },
  take: { en: "Take this book with you.", ru: "Возьми эту книгу с собой.", transcription: "Тэ́йк зис бук уиз ю" },
  give: { en: "Please give me your phone.", ru: "Пожалуйста, дай мне телефон.", transcription: "Пли́з гив ми ёр фо́ун" },
  day: { en: "Today is a beautiful day.", ru: "Сегодня прекрасный день.", transcription: "Тудэ́й из э бью́тифул дэ́й" },
  night: { en: "Good night, sleep well.", ru: "Спокойной ночи, спи хорошо.", transcription: "Гуд на́йт, сли́п уэ́л" },
  name: { en: "What is your name?", ru: "Как тебя зовут?", transcription: "Уо́т из ёр нэ́йм" },
  water: { en: "I drink a lot of water.", ru: "Я пью много воды.", transcription: "Ай дринк э лот ов уо́тэр" },
  food: { en: "The food here is delicious.", ru: "Еда здесь вкусная.", transcription: "Зэ фу́д хи́р из дили́шэс" },
  home: { en: "I want to go home.", ru: "Я хочу пойти домой.", transcription: "Ай уо́нт ту го́у хо́ум" },
  man: { en: "That man is very tall.", ru: "Тот мужчина очень высокий.", transcription: "Зэ́т мэ́н из вэ́ри то́л" },
  woman: { en: "The woman is reading a book.", ru: "Женщина читает книгу.", transcription: "Зэ ву́мэн из ри́дин э бу́к" },
  child: { en: "The child is playing outside.", ru: "Ребёнок играет на улице.", transcription: "Зэ ча́йлд из плэ́йин аутса́йд" },
  friend: { en: "She is my best friend.", ru: "Она моя лучшая подруга.", transcription: "Ши из май бэ́ст фрэ́нд" },
  family: { en: "My family is very big.", ru: "Моя семья очень большая.", transcription: "Май фэ́мили из вэ́ри биг" },
  love: { en: "I love my parents.", ru: "Я люблю своих родителей.", transcription: "Ай лав май пэ́рэнтс" },
  life: { en: "Life is full of surprises.", ru: "Жизнь полна сюрпризов.", transcription: "Лайф из фул ов сэрпра́йзиз" },
  world: { en: "The world is a beautiful place.", ru: "Мир — прекрасное место.", transcription: "Зэ уо́рлд из э бью́тифул плэ́йс" },
  year: { en: "This year was very productive.", ru: "Этот год был очень продуктивным.", transcription: "Зис йи́р уоз вэ́ри продакти́в" },
  new: { en: "I bought a new car.", ru: "Я купил новую машину.", transcription: "Ай бо́т э нью кар" },
  old: { en: "This is an old building.", ru: "Это старое здание.", transcription: "Зис из эн о́улд би́лдин" },
  great: { en: "You did a great job!", ru: "Ты отлично справился!", transcription: "Ю дид э грэ́йт джо́б" },
  long: { en: "It was a long journey.", ru: "Это было долгое путешествие.", transcription: "Ит уоз э лон джё́рни" },
  little: { en: "I have a little sister.", ru: "У меня есть младшая сестра.", transcription: "Ай хэ́в э ли́тл си́стэр" },
  own: { en: "I have my own room.", ru: "У меня есть своя комната.", transcription: "Ай хэ́в май о́ун рум" },
  other: { en: "Let's try the other way.", ru: "Давай попробуем другой путь.", transcription: "Лэтс тра́й зэ а́зэр уэ́й" },
  right: { en: "You are absolutely right.", ru: "Ты абсолютно прав.", transcription: "Ю ар э́бсолю́тли ра́йт" },
  hand: { en: "Give me your hand.", ru: "Дай мне руку.", transcription: "Гив ми ёр хэ́нд" },
  eye: { en: "She has blue eyes.", ru: "У неё голубые глаза.", transcription: "Ши хэ́з блу а́йз" },
  head: { en: "He shook his head.", ru: "Он покачал головой.", transcription: "Хи шу́к хиз хэ́д" },
  back: { en: "I'll be right back.", ru: "Я сейчас вернусь.", transcription: "Айл би ра́йт бэ́к" },
  way: { en: "This is the right way.", ru: "Это правильный путь.", transcription: "Зис из зэ ра́йт уэ́й" },
  place: { en: "This is a nice place.", ru: "Это хорошее место.", transcription: "Зис из э на́йс плэ́йс" },
  car: { en: "My car is parked outside.", ru: "Моя машина припаркована снаружи.", transcription: "Май кар из паркт аутса́йд" },
  people: { en: "Many people like music.", ru: "Многие люди любят музыку.", transcription: "Мэ́ни пи́пл лайк мью́зик" },
  part: { en: "This is part of the plan.", ru: "Это часть плана.", transcription: "Зис из парт ов зэ плэ́н" },
  house: { en: "They built a new house.", ru: "Они построили новый дом.", transcription: "Зэ́й билт э нью ха́ус" },
  school: { en: "The children go to school.", ru: "Дети ходят в школу.", transcription: "Зэ чи́лдрэн го́у ту ску́л" },
  country: { en: "Russia is a big country.", ru: "Россия — большая страна.", transcription: "Ра́ша из э биг ка́нтри" },
  story: { en: "Tell me a funny story.", ru: "Расскажи мне смешную историю.", transcription: "Тэ́л ми э фа́ни сто́ри" },
  week: { en: "I work five days a week.", ru: "Я работаю пять дней в неделю.", transcription: "Ай уо́рк файв дэ́йз э уи́к" },
  mother: { en: "My mother cooks very well.", ru: "Моя мама очень хорошо готовит.", transcription: "Май ма́зэр кукс вэ́ри уэ́л" },
  father: { en: "My father is a doctor.", ru: "Мой отец — врач.", transcription: "Май фа́зэр из э до́ктор" },
  book: { en: "I'm reading an interesting book.", ru: "Я читаю интересную книгу.", transcription: "Айм ри́дин эн и́нтрэстин бук" },
  door: { en: "Please close the door.", ru: "Пожалуйста, закройте дверь.", transcription: "Пли́з кло́уз зэ до́р" },
  morning: { en: "Good morning, everyone!", ru: "Доброе утро, все!", transcription: "Гуд мо́рнин, э́вриуан" },
  city: { en: "Moscow is a big city.", ru: "Москва — большой город.", transcription: "Мо́скоу из э биг си́ти" },
  room: { en: "This room is very clean.", ru: "Эта комната очень чистая.", transcription: "Зис рум из вэ́ри кли́н" },
  eat: { en: "Let's eat lunch together.", ru: "Давай пообедаем вместе.", transcription: "Лэтс и́т ланч тугэ́зэр" },
  run: { en: "I run every morning.", ru: "Я бегаю каждое утро.", transcription: "Ай ран э́ври мо́рнин" },
  play: { en: "Children love to play outside.", ru: "Дети любят играть на улице.", transcription: "Чи́лдрэн лав ту плэ́й аутса́йд" },
  read: { en: "I like to read before bed.", ru: "Я люблю читать перед сном.", transcription: "Ай ла́йк ту ри́д бифо́р бэ́д" },
  write: { en: "Please write your name here.", ru: "Пожалуйста, напишите своё имя здесь.", transcription: "Пли́з ра́йт ёр нэ́йм хи́р" },
  talk: { en: "We need to talk about this.", ru: "Нам нужно поговорить об этом.", transcription: "Уи ни́д ту то́к эба́ут зис" },
  listen: { en: "Listen to me carefully.", ru: "Слушай меня внимательно.", transcription: "Ли́сн ту ми кэ́рфули" },
  open: { en: "Open your books, please.", ru: "Откройте книги, пожалуйста.", transcription: "О́упэн ёр букс, пли́з" },
  close: { en: "Close your eyes and relax.", ru: "Закрой глаза и расслабься.", transcription: "Кло́уз ёр а́йз энд рилэ́кс" },
  sit: { en: "Please sit down.", ru: "Пожалуйста, сядьте.", transcription: "Пли́з сит да́ун" },
  stand: { en: "Stand up and stretch.", ru: "Встаньте и потянитесь.", transcription: "Стэ́нд ап энд стрэ́тч" },
  walk: { en: "I walk to work every day.", ru: "Я хожу на работу пешком каждый день.", transcription: "Ай уо́к ту уо́рк э́ври дэ́й" },
  ask: { en: "Can I ask you a question?", ru: "Могу я задать тебе вопрос?", transcription: "Кэн ай а́ск ю э куэ́стшен" },
  try: { en: "Try to do your best.", ru: "Постарайся сделать всё возможное.", transcription: "Тра́й ту ду ёр бэ́ст" },
  feel: { en: "I feel happy today.", ru: "Я чувствую себя счастливым сегодня.", transcription: "Ай фи́л хэ́пи тудэ́й" },
  leave: { en: "I have to leave now.", ru: "Мне нужно уходить.", transcription: "Ай хэ́в ту ли́в на́у" },
  call: { en: "I'll call you tomorrow.", ru: "Я позвоню тебе завтра.", transcription: "Айл ко́л ю тумо́роу" },
  turn: { en: "Turn left at the corner.", ru: "Поверни налево на углу.", transcription: "Тёрн лэ́фт эт зэ ко́рнэр" },
  move: { en: "Don't move, stay still!", ru: "Не двигайся, стой на месте!", transcription: "До́унт му́в, стэ́й стил" },
  live: { en: "I live in a small town.", ru: "Я живу в маленьком городе.", transcription: "Ай лив ин э смо́л та́ун" },
  begin: { en: "Let's begin the lesson.", ru: "Давайте начнём урок.", transcription: "Лэтс биги́н зэ лэ́сн" },
  show: { en: "Show me your new phone.", ru: "Покажи мне свой новый телефон.", transcription: "Шо́у ми ёр нью фо́ун" },
  hear: { en: "I can hear the birds singing.", ru: "Я слышу, как поют птицы.", transcription: "Ай кэ́н хи́р зэ бёрдз си́нин" },
  stop: { en: "Please stop talking.", ru: "Пожалуйста, прекратите разговаривать.", transcription: "Пли́з стоп то́кин" },
  keep: { en: "Keep this book for me.", ru: "Сохрани эту книгу для меня.", transcription: "Ки́п зис бук фор ми" },
  start: { en: "We start work at nine.", ru: "Мы начинаем работу в девять.", transcription: "Уи старт уо́рк эт на́йн" },
  hold: { en: "Hold my hand.", ru: "Возьми меня за руку.", transcription: "Хо́улд май хэ́нд" },
  put: { en: "Put the bag on the table.", ru: "Положи сумку на стол.", transcription: "Пут зэ бэ́г он зэ тэ́йбл" },
  learn: { en: "I want to learn to swim.", ru: "Я хочу научиться плавать.", transcription: "Ай уо́нт ту лёрн ту суи́м" },
  // Level 2
  budget: { en: "We need to plan our budget.", ru: "Нам нужно спланировать бюджет.", transcription: "Уи ни́д ту плэ́н а́уэр ба́джит" },
  balance: { en: "Check your bank balance.", ru: "Проверь свой банковский баланс.", transcription: "Чэк ёр бэ́нк бэ́лэнс" },
  income: { en: "His income has increased.", ru: "Его доход увеличился.", transcription: "Хиз и́нкам хэз инкри́ст" },
  expense: { en: "Rent is my biggest expense.", ru: "Аренда — мой самый большой расход.", transcription: "Рэнт из май би́гэст икспэ́нс" },
  savings: { en: "Put some money into savings.", ru: "Отложи немного денег в накопления.", transcription: "Пут сам ма́ни и́нту сэ́йвинз" },
  profit: { en: "The company made a big profit.", ru: "Компания получила большую прибыль.", transcription: "Зэ ка́мпэни мэ́йд э биг про́фит" },
  growth: { en: "Economic growth is slowing down.", ru: "Экономический рост замедляется.", transcription: "Эконо́мик гро́ус из сло́уин да́ун" },
  success: { en: "Hard work leads to success.", ru: "Упорный труд ведёт к успеху.", transcription: "Хард уо́рк ли́дз ту саксэ́с" },
  improve: { en: "I want to improve my English.", ru: "Я хочу улучшить свой английский.", transcription: "Ай уо́нт ту импру́в май и́нглиш" },
  achieve: { en: "She achieved her goals.", ru: "Она достигла своих целей.", transcription: "Ши эчи́вд хёр го́улз" },
  market: { en: "The market is very competitive.", ru: "Рынок очень конкурентный.", transcription: "Зэ ма́ркит из вэ́ри компэ́тэтив" },
  price: { en: "What is the price of this?", ru: "Какова цена этого?", transcription: "Уо́т из зэ пра́йс ов зис" },
  value: { en: "This has great value.", ru: "Это имеет большую ценность.", transcription: "Зис хэ́з грэ́йт вэ́лью" },
  trade: { en: "International trade is important.", ru: "Международная торговля важна.", transcription: "Интэрнэ́шнл трэ́йд из импо́ртэнт" },
  manage: { en: "She manages a team of ten.", ru: "Она управляет командой из десяти человек.", transcription: "Ши мэ́нэджиз э ти́м ов тэн" },
  change: { en: "Things will change soon.", ru: "Скоро всё изменится.", transcription: "Синз уил чэ́йндж су́н" },
  order: { en: "I'd like to place an order.", ru: "Я хотел бы сделать заказ.", transcription: "Айд ла́йк ту плэ́йс эн о́рдэр" },
  number: { en: "What's your phone number?", ru: "Какой у тебя номер телефона?", transcription: "Уо́тс ёр фо́ун на́мбэр" },
  group: { en: "A group of students arrived.", ru: "Прибыла группа студентов.", transcription: "Э гру́п ов стью́дэнтс эра́йвд" },
  problem: { en: "We have a serious problem.", ru: "У нас серьёзная проблема.", transcription: "Уи хэ́в э си́риэс про́блэм" },
  fact: { en: "This is a well-known fact.", ru: "Это общеизвестный факт.", transcription: "Зис из э уэ́л-но́ун фэ́кт" },
  result: { en: "The result was surprising.", ru: "Результат был удивительным.", transcription: "Зэ ризалт уоз сэрпра́йзин" },
  question: { en: "That's a good question.", ru: "Это хороший вопрос.", transcription: "Зэ́тс э гуд куэ́стшен" },
  answer: { en: "I don't know the answer.", ru: "Я не знаю ответа.", transcription: "Ай до́унт но́у зэ а́нсэр" },
  reason: { en: "What is the reason for this?", ru: "Какова причина этого?", transcription: "Уо́т из зэ ри́зн фор зис" },
  study: { en: "I study English every day.", ru: "Я учу английский каждый день.", transcription: "Ай ста́ди и́нглиш э́ври дэ́й" },
  program: { en: "This program is very useful.", ru: "Эта программа очень полезна.", transcription: "Зис про́угрэм из вэ́ри ю́сфул" },
  point: { en: "You have a good point.", ru: "У тебя хороший аргумент.", transcription: "Ю хэ́в э гуд по́йнт" },
  company: { en: "He works for a big company.", ru: "Он работает в большой компании.", transcription: "Хи уо́ркс фор э биг ка́мпэни" },
  system: { en: "The system needs an update.", ru: "Система нуждается в обновлении.", transcription: "Зэ си́стэм ни́дз эн апдэ́йт" },
  area: { en: "This area is very quiet.", ru: "Этот район очень тихий.", transcription: "Зис э́риэ из вэ́ри куа́йэт" },
  power: { en: "Knowledge is power.", ru: "Знание — сила.", transcription: "Но́лидж из па́уэр" },
  idea: { en: "That's a brilliant idea!", ru: "Это блестящая идея!", transcription: "Зэ́тс э бри́лиэнт айди́э" },
  plan: { en: "What's your plan for today?", ru: "Какой у тебя план на сегодня?", transcription: "Уо́тс ёр плэ́н фор тудэ́й" },
  line: { en: "Wait in line, please.", ru: "Пожалуйста, ждите в очереди.", transcription: "Уэ́йт ин ла́йн, пли́з" },
  example: { en: "Can you give me an example?", ru: "Можете привести пример?", transcription: "Кэн ю гив ми эн игза́мпл" },
  thing: { en: "The most important thing is health.", ru: "Самое важное — здоровье.", transcription: "Зэ мо́уст импо́ртэнт синг из хэ́лс" },
  service: { en: "The service here is excellent.", ru: "Обслуживание здесь отличное.", transcription: "Зэ сё́рвис хи́р из э́ксэлэнт" },
  report: { en: "I need to write a report.", ru: "Мне нужно написать отчёт.", transcription: "Ай ни́д ту ра́йт э рипо́рт" },
  case: { en: "In that case, let's wait.", ru: "В таком случае, давайте подождём.", transcription: "Ин зэ́т кэ́йс, лэтс уэ́йт" },
  rate: { en: "The interest rate is low.", ru: "Процентная ставка низкая.", transcription: "Зэ и́нтрэст рэ́йт из ло́у" },
  cost: { en: "How much does it cost?", ru: "Сколько это стоит?", transcription: "Ха́у мач даз ит кост" },
  office: { en: "I work in an office.", ru: "Я работаю в офисе.", transcription: "Ай уо́рк ин эн о́фис" },
  share: { en: "Let me share this with you.", ru: "Позволь поделиться этим с тобой.", transcription: "Лэт ми шэ́р зис уиз ю" },
  support: { en: "Thank you for your support.", ru: "Спасибо за поддержку.", transcription: "Сэ́нк ю фор ёр сэпо́рт" },
  control: { en: "You need to control your emotions.", ru: "Тебе нужно контролировать эмоции.", transcription: "Ю ни́д ту контро́ул ёр имо́ушнз" },
  develop: { en: "We need to develop a new plan.", ru: "Нам нужно разработать новый план.", transcription: "Уи ни́д ту дивэ́лоп э нью плэ́н" },
  produce: { en: "This factory produces cars.", ru: "Этот завод производит машины.", transcription: "Зис фэ́ктори продью́сиз карз" },
  offer: { en: "They offered me a job.", ru: "Мне предложили работу.", transcription: "Зэ́й о́фэрд ми э джоб" },
  receive: { en: "I received your letter.", ru: "Я получил твоё письмо.", transcription: "Ай риси́вд ёр лэ́тэр" },
  decide: { en: "We need to decide quickly.", ru: "Нам нужно решить быстро.", transcription: "Уи ни́д ту диса́йд куи́кли" },
  return: { en: "I will return next week.", ru: "Я вернусь на следующей неделе.", transcription: "Ай уил ритё́рн нэкст уи́к" },
  build: { en: "They plan to build a school.", ru: "Они планируют построить школу.", transcription: "Зэ́й плэ́н ту билд э ску́л" },
  spend: { en: "Don't spend too much money.", ru: "Не трать слишком много денег.", transcription: "До́унт спэ́нд ту мач ма́ни" },
  grow: { en: "Children grow up fast.", ru: "Дети быстро растут.", transcription: "Чи́лдрэн гро́у ап фа́ст" },
  allow: { en: "They don't allow pets here.", ru: "Здесь не разрешают домашних животных.", transcription: "Зэ́й до́унт эла́у пэтс хи́р" },
  add: { en: "Add some sugar to the tea.", ru: "Добавь немного сахара в чай.", transcription: "Э́д сам шу́гэр ту зэ ти́" },
  meet: { en: "Let's meet at the café.", ru: "Давай встретимся в кафе.", transcription: "Лэтс ми́т эт зэ кафэ́" },
  pay: { en: "I need to pay the bill.", ru: "Мне нужно оплатить счёт.", transcription: "Ай ни́д ту пэ́й зэ бил" },
  lead: { en: "She will lead the project.", ru: "Она возглавит проект.", transcription: "Ши уил ли́д зэ про́джект" },
  continue: { en: "Please continue reading.", ru: "Пожалуйста, продолжайте читать.", transcription: "Пли́з конти́нью ри́дин" },
  set: { en: "Set the alarm for 7 AM.", ru: "Поставь будильник на 7 утра.", transcription: "Сэт зэ эла́рм фор сэ́вн эй-э́м" },
  interest: { en: "I have an interest in science.", ru: "Меня интересует наука.", transcription: "Ай хэ́в эн и́нтрэст ин са́йэнс" },
  important: { en: "This is very important.", ru: "Это очень важно.", transcription: "Зис из вэ́ри импо́ртэнт" },
  possible: { en: "Is it possible to change?", ru: "Возможно ли это изменить?", transcription: "Из ит по́сибл ту чэ́йндж" },
  early: { en: "I woke up early today.", ru: "Я проснулся рано сегодня.", transcription: "Ай уо́ук ап ё́рли тудэ́й" },
  young: { en: "She is very young.", ru: "Она очень молодая.", transcription: "Ши из вэ́ри янг" },
  general: { en: "In general, I agree.", ru: "В целом, я согласен.", transcription: "Ин джэ́нэрэл, ай эгри́" },
  special: { en: "Today is a special day.", ru: "Сегодня особенный день.", transcription: "Тудэ́й из э спэ́шл дэ́й" },
  free: { en: "Are you free tonight?", ru: "Ты свободен сегодня вечером?", transcription: "Ар ю фри́ тунайт" },
  clear: { en: "The instructions are clear.", ru: "Инструкции понятны.", transcription: "Зэ инстра́кшнз ар кли́р" },
  sure: { en: "I'm sure about it.", ru: "Я в этом уверен.", transcription: "Айм шу́р эба́ут ит" },
  full: { en: "The bus is full.", ru: "Автобус полный.", transcription: "Зэ бас из фул" },
  easy: { en: "This task is easy.", ru: "Это задание лёгкое.", transcription: "Зис таск из и́зи" },
  hard: { en: "The exam was very hard.", ru: "Экзамен был очень трудным.", transcription: "Зэ игзэ́м уоз вэ́ри хард" },
  strong: { en: "He is very strong.", ru: "Он очень сильный.", transcription: "Хи из вэ́ри строн" },
  happy: { en: "She looks very happy.", ru: "Она выглядит очень счастливой.", transcription: "Ши лукс вэ́ри хэ́пи" },
  ready: { en: "Are you ready to go?", ru: "Ты готов идти?", transcription: "Ар ю рэ́ди ту го́у" },
  different: { en: "These are two different things.", ru: "Это две разные вещи.", transcription: "Зи́з ар ту ди́фрэнт синз" },
  public: { en: "This is a public park.", ru: "Это общественный парк.", transcription: "Зис из э па́блик парк" },
  simple: { en: "The answer is simple.", ru: "Ответ простой.", transcription: "Зэ а́нсэр из си́мпл" },
  whole: { en: "I ate the whole pizza.", ru: "Я съел целую пиццу.", transcription: "Ай эйт зэ хо́ул пи́тсэ" },
  common: { en: "This is a common mistake.", ru: "Это распространённая ошибка.", transcription: "Зис из э ко́мэн мистэ́йк" },
  real: { en: "Is this a real diamond?", ru: "Это настоящий бриллиант?", transcription: "Из зис э ри́эл да́ймэнд" },
  able: { en: "She is able to swim well.", ru: "Она умеет хорошо плавать.", transcription: "Ши из э́йбл ту суи́м уэ́л" },
  available: { en: "Is the doctor available?", ru: "Врач доступен?", transcription: "Из зэ до́ктор эвэ́йлэбл" },
  certain: { en: "I'm certain he will come.", ru: "Я уверен, что он придёт.", transcription: "Айм сё́ртн хи уил кам" },
  current: { en: "What is the current situation?", ru: "Какова текущая ситуация?", transcription: "Уо́т из зэ ка́рэнт ситуэ́йшн" },
  recent: { en: "A recent study showed this.", ru: "Недавнее исследование показало это.", transcription: "Э ри́сэнт ста́ди шо́уд зис" },
  final: { en: "This is the final answer.", ru: "Это окончательный ответ.", transcription: "Зис из зэ фа́йнл а́нсэр" },
  present: { en: "She is not present today.", ru: "Её сегодня нет.", transcription: "Ши из нот прэ́зэнт тудэ́й" },
  single: { en: "Every single word matters.", ru: "Каждое слово имеет значение.", transcription: "Э́ври си́нгл уо́рд мэ́тэрз" },
  personal: { en: "This is a personal matter.", ru: "Это личное дело.", transcription: "Зис из э пё́рсэнл мэ́тэр" },
  major: { en: "This is a major problem.", ru: "Это серьёзная проблема.", transcription: "Зис из э мэ́йджэр про́блэм" },
  social: { en: "Social media is popular.", ru: "Социальные сети популярны.", transcription: "Со́ушл ми́диэ из по́пьюлэр" },
  natural: { en: "It looks very natural.", ru: "Это выглядит очень натурально.", transcription: "Ит лукс вэ́ри нэ́тчрэл" },
  total: { en: "The total cost is $500.", ru: "Общая стоимость — $500.", transcription: "Зэ то́утл кост из файв ха́ндрэд до́лэрз" },
  // Level 3
  capital: { en: "We need more capital to start.", ru: "Нам нужно больше капитала для старта.", transcription: "Уи ни́д мор кэ́питл ту старт" },
  currency: { en: "The local currency is weak.", ru: "Местная валюта слабая.", transcription: "Зэ ло́укэл ка́рэнси из уи́к" },
  deposit: { en: "I made a deposit at the bank.", ru: "Я сделал вклад в банке.", transcription: "Ай мэ́йд э дипо́зит эт зэ бэ́нк" },
  invest: { en: "He decided to invest in stocks.", ru: "Он решил инвестировать в акции.", transcription: "Хи диса́йдид ту инвэ́ст ин стокс" },
  revenue: { en: "The company's revenue grew.", ru: "Выручка компании выросла.", transcription: "Зэ ка́мпэниз рэ́вэнью грю́" },
  transfer: { en: "I need to transfer money.", ru: "Мне нужно перевести деньги.", transcription: "Ай ни́д ту трэ́нсфёр ма́ни" },
  strategy: { en: "We need a new strategy.", ru: "Нам нужна новая стратегия.", transcription: "Уи ни́д э нью стрэ́тэджи" },
  valuable: { en: "Time is the most valuable resource.", ru: "Время — самый ценный ресурс.", transcription: "Тайм из зэ мо́уст вэ́лью-эбл рисо́рс" },
  patience: { en: "You need patience to learn.", ru: "Чтобы учиться, нужно терпение.", transcription: "Ю ни́д пэ́йшнс ту лёрн" },
  knowledge: { en: "Knowledge is the key to success.", ru: "Знание — ключ к успеху.", transcription: "Но́лидж из зэ ки́ ту саксэ́с" },
  account: { en: "I opened a bank account.", ru: "Я открыл банковский счёт.", transcription: "Ай о́упэнд э бэ́нк эка́унт" },
  payment: { en: "The payment is due tomorrow.", ru: "Оплата должна быть завтра.", transcription: "Зэ пэ́ймэнт из дью тумо́роу" },
  receipt: { en: "Keep the receipt for returns.", ru: "Сохраните квитанцию для возврата.", transcription: "Ки́п зэ риси́т фор ритё́рнз" },
  contract: { en: "Sign the contract here.", ru: "Подпишите контракт здесь.", transcription: "Са́йн зэ ко́нтрэкт хи́р" },
  authority: { en: "He has the authority to decide.", ru: "Он имеет полномочия решать.", transcription: "Хи хэ́з зэ осо́рити ту диса́йд" },
  evidence: { en: "There is no evidence of fraud.", ru: "Нет доказательств мошенничества.", transcription: "Зэр из но́у э́видэнс ов фро́д" },
  experience: { en: "She has 10 years of experience.", ru: "У неё 10 лет опыта.", transcription: "Ши хэ́з тэн йи́рз ов икспи́риэнс" },
  education: { en: "Education is very important.", ru: "Образование очень важно.", transcription: "Эдьюкэ́йшн из вэ́ри импо́ртэнт" },
  community: { en: "Our community is very friendly.", ru: "Наше сообщество очень дружелюбное.", transcription: "А́уэр комью́нити из вэ́ри фрэ́ндли" },
  technology: { en: "Technology changes everything.", ru: "Технологии меняют всё.", transcription: "Тэкно́лоджи чэ́йнджиз э́врисин" },
  situation: { en: "The situation is under control.", ru: "Ситуация под контролем.", transcription: "Зэ ситуэ́йшн из а́ндэр контро́ул" },
  activity: { en: "Physical activity is important.", ru: "Физическая активность важна.", transcription: "Фи́зикэл эктиви́ти из импо́ртэнт" },
  material: { en: "We need more building material.", ru: "Нам нужно больше стройматериала.", transcription: "Уи ни́д мор би́лдин мэти́риэл" },
  practice: { en: "Practice makes perfect.", ru: "Практика ведёт к совершенству.", transcription: "Прэ́ктис мэ́йкс пё́рфикт" },
  performance: { en: "Her performance was excellent.", ru: "Её выступление было отличным.", transcription: "Хёр пэрфо́рмэнс уоз э́ксэлэнт" },
  environment: { en: "We must protect the environment.", ru: "Мы должны защищать окружающую среду.", transcription: "Уи маст протэ́кт зэ инва́йрэнмэнт" },
  opportunity: { en: "This is a great opportunity.", ru: "Это отличная возможность.", transcription: "Зис из э грэ́йт опортью́нити" },
  relationship: { en: "They have a good relationship.", ru: "У них хорошие отношения.", transcription: "Зэ́й хэ́в э гуд рилэ́йшншип" },
  management: { en: "Good management is essential.", ru: "Хорошее управление необходимо.", transcription: "Гуд мэ́нэджмэнт из исэ́ншл" },
  development: { en: "The development is progressing well.", ru: "Разработка продвигается хорошо.", transcription: "Зэ дивэ́лопмэнт из прогрэ́син уэ́л" },
  operation: { en: "The operation was successful.", ru: "Операция прошла успешно.", transcription: "Зэ опэрэ́йшн уоз саксэ́сфул" },
  production: { en: "Production has increased this year.", ru: "Производство выросло в этом году.", transcription: "Продакшн хэз инкри́ст зис йи́р" },
  agreement: { en: "We reached an agreement.", ru: "Мы достигли соглашения.", transcription: "Уи ри́чт эн эгри́мэнт" },
  condition: { en: "The car is in good condition.", ru: "Машина в хорошем состоянии.", transcription: "Зэ кар из ин гуд конди́шн" },
  attention: { en: "Pay attention to the details.", ru: "Обратите внимание на детали.", transcription: "Пэ́й этэ́ншн ту зэ дитэ́йлз" },
  direction: { en: "Go in this direction.", ru: "Идите в этом направлении.", transcription: "Го́у ин зис дирэ́кшн" },
  difference: { en: "What's the difference between them?", ru: "В чём разница между ними?", transcription: "Уо́тс зэ ди́фрэнс битуи́н зэм" },
  position: { en: "I applied for this position.", ru: "Я подал заявку на эту позицию.", transcription: "Ай эпла́йд фор зис пози́шн" },
  standard: { en: "This meets our quality standard.", ru: "Это соответствует нашему стандарту качества.", transcription: "Зис ми́тс а́уэр куо́лити стэ́ндэрд" },
  resource: { en: "Water is a precious resource.", ru: "Вода — ценный ресурс.", transcription: "Уо́тэр из э прэ́шэс рисо́рс" },
  measure: { en: "We need to measure the results.", ru: "Нам нужно измерить результаты.", transcription: "Уи ни́д ту мэ́жэр зэ ризалтс" },
  compare: { en: "Let's compare these two options.", ru: "Давайте сравним эти два варианта.", transcription: "Лэтс компэ́р зи́з ту о́пшнз" },
  consider: { en: "Please consider my proposal.", ru: "Пожалуйста, рассмотрите моё предложение.", transcription: "Пли́з конси́дэр май пропо́узл" },
  describe: { en: "Can you describe the suspect?", ru: "Вы можете описать подозреваемого?", transcription: "Кэн ю дискра́йб зэ саспэ́кт" },
  determine: { en: "We need to determine the cause.", ru: "Нам нужно определить причину.", transcription: "Уи ни́д ту дитё́рмин зэ ко́з" },
  establish: { en: "They established the company in 2010.", ru: "Они основали компанию в 2010 году.", transcription: "Зэ́й истэ́блишт зэ ка́мпэни ин тую́нти тэн" },
  indicate: { en: "The data indicates growth.", ru: "Данные указывают на рост.", transcription: "Зэ дэ́йтэ и́ндикэйтс гро́ус" },
  involve: { en: "This will involve a lot of work.", ru: "Это потребует много работы.", transcription: "Зис уил инво́лв э лот ов уо́рк" },
  maintain: { en: "We must maintain quality.", ru: "Мы должны поддерживать качество.", transcription: "Уи маст мэйнтэ́йн куо́лити" },
  obtain: { en: "How can I obtain a visa?", ru: "Как я могу получить визу?", transcription: "Ха́у кэн ай обтэ́йн э ви́зэ" },
  occur: { en: "Accidents can occur anywhere.", ru: "Несчастные случаи могут произойти где угодно.", transcription: "Э́ксидэнтс кэн окё́р э́ниуэр" },
  operate: { en: "Can you operate this machine?", ru: "Вы можете управлять этой машиной?", transcription: "Кэн ю о́пэрэйт зис мэши́н" },
  perform: { en: "She performed brilliantly.", ru: "Она выступила блестяще.", transcription: "Ши пэрфо́рмд бри́лиэнтли" },
  prepare: { en: "I need to prepare for the meeting.", ru: "Мне нужно подготовиться к встрече.", transcription: "Ай ни́д ту припэ́р фор зэ ми́тин" },
  prevent: { en: "We must prevent this from happening.", ru: "Мы должны предотвратить это.", transcription: "Уи маст привэ́нт зис фром хэ́пэнин" },
  protect: { en: "We must protect our children.", ru: "Мы должны защищать наших детей.", transcription: "Уи маст протэ́кт а́уэр чи́лдрэн" },
  provide: { en: "The hotel provides free Wi-Fi.", ru: "Отель предоставляет бесплатный Wi-Fi.", transcription: "Зэ хоутэ́л прова́йдз фри уай-фа́й" },
  reduce: { en: "We need to reduce expenses.", ru: "Нам нужно сократить расходы.", transcription: "Уи ни́д ту ридью́с икспэ́нсиз" },
  remove: { en: "Please remove your shoes.", ru: "Пожалуйста, снимите обувь.", transcription: "Пли́з риму́в ёр шу́з" },
  replace: { en: "We need to replace the battery.", ru: "Нам нужно заменить батарейку.", transcription: "Уи ни́д ту риплэ́йс зэ бэ́тэри" },
  require: { en: "This job requires experience.", ru: "Эта работа требует опыта.", transcription: "Зис джоб рикуа́йэрз икспи́риэнс" },
  respond: { en: "Please respond to my email.", ru: "Пожалуйста, ответьте на моё письмо.", transcription: "Пли́з риспо́нд ту май и́мэйл" },
  select: { en: "Select the best option.", ru: "Выберите лучший вариант.", transcription: "Силэ́кт зэ бэ́ст о́пшн" },
  separate: { en: "Separate the eggs from the flour.", ru: "Отделите яйца от муки.", transcription: "Сэ́пэрэйт зэ эгз фром зэ фла́уэр" },
  suggest: { en: "I suggest we take a break.", ru: "Предлагаю сделать перерыв.", transcription: "Ай сэджэ́ст уи тэ́йк э брэ́йк" },
  identify: { en: "Can you identify the problem?", ru: "Вы можете определить проблему?", transcription: "Кэн ю айдэ́нтифай зэ про́блэм" },
  effective: { en: "This method is very effective.", ru: "Этот метод очень эффективный.", transcription: "Зис мэ́сод из вэ́ри ифэ́ктив" },
  financial: { en: "We need financial support.", ru: "Нам нужна финансовая поддержка.", transcription: "Уи ни́д файнэ́ншл сэпо́рт" },
  physical: { en: "Physical exercise is healthy.", ru: "Физические упражнения полезны для здоровья.", transcription: "Фи́зикэл э́ксэрсайз из хэ́лси" },
  traditional: { en: "This is a traditional recipe.", ru: "Это традиционный рецепт.", transcription: "Зис из э трэди́шнл рэ́сипи" },
  cultural: { en: "There are many cultural events.", ru: "Здесь много культурных мероприятий.", transcription: "Зэр ар мэ́ни ка́лчэрэл ивэ́нтс" },
  professional: { en: "She is a professional dancer.", ru: "Она профессиональная танцовщица.", transcription: "Ши из э профэ́шнл дэ́нсэр" },
  significant: { en: "This is a significant discovery.", ru: "Это значительное открытие.", transcription: "Зис из э сигни́фикэнт диска́вэри" },
  similar: { en: "These two are very similar.", ru: "Эти два очень похожи.", transcription: "Зи́з ту ар вэ́ри си́милэр" },
  various: { en: "There are various options.", ru: "Есть различные варианты.", transcription: "Зэр ар вэ́риэс о́пшнз" },
  specific: { en: "Be more specific, please.", ru: "Будьте конкретнее, пожалуйста.", transcription: "Би мор спэси́фик, пли́з" },
  necessary: { en: "Is it really necessary?", ru: "Это действительно необходимо?", transcription: "Из ит ри́эли нэ́сэсэри" },
  potential: { en: "She has great potential.", ru: "У неё большой потенциал.", transcription: "Ши хэ́з грэ́йт потэ́ншл" },
  additional: { en: "Do you need additional help?", ru: "Вам нужна дополнительная помощь?", transcription: "Ду ю ни́д эди́шнл хэ́лп" },
  economic: { en: "The economic crisis affected everyone.", ru: "Экономический кризис затронул всех.", transcription: "Зэ и́кэно́мик кра́йсис эфэ́ктид э́вриуан" },
  commercial: { en: "This is a commercial building.", ru: "Это коммерческое здание.", transcription: "Зис из э комё́ршл би́лдин" },
  responsible: { en: "Who is responsible for this?", ru: "Кто за это отвечает?", transcription: "Ху из риспо́нсибл фор зис" },
  appropriate: { en: "This is not appropriate behavior.", ru: "Это неподобающее поведение.", transcription: "Зис из нот эпро́уприэт бихэ́йвиэр" },
  competitive: { en: "The market is very competitive.", ru: "Рынок очень конкурентный.", transcription: "Зэ ма́ркит из вэ́ри компэ́тэтив" },
  independent: { en: "She became financially independent.", ru: "Она стала финансово независимой.", transcription: "Ши бикэ́йм файнэ́ншли индипэ́ндэнт" },
  successful: { en: "He is a successful businessman.", ru: "Он успешный бизнесмен.", transcription: "Хи из э саксэ́сфул би́знисмэн" },
  reasonable: { en: "The price is reasonable.", ru: "Цена разумная.", transcription: "Зэ пра́йс из ри́знэбл" },
  alternative: { en: "Is there an alternative solution?", ru: "Есть ли альтернативное решение?", transcription: "Из зэр эн олтё́рнэтив солю́шн" },
  essential: { en: "Water is essential for life.", ru: "Вода необходима для жизни.", transcription: "Уо́тэр из исэ́ншл фор ла́йф" },
  critical: { en: "This is a critical moment.", ru: "Это критический момент.", transcription: "Зис из э кри́тикэл мо́умэнт" },
  complex: { en: "This is a complex problem.", ru: "Это сложная проблема.", transcription: "Зис из э ко́мплэкс про́блэм" },
  regular: { en: "I have regular meetings.", ru: "У меня регулярные встречи.", transcription: "Ай хэ́в рэ́гьюлэр ми́тинз" },
  primary: { en: "Education is the primary goal.", ru: "Образование — первостепенная цель.", transcription: "Эдьюкэ́йшн из зэ пра́ймэри го́ул" },
  positive: { en: "Stay positive and work hard.", ru: "Оставайся позитивным и работай усердно.", transcription: "Стэ́й по́зитив энд уо́рк хард" },
  negative: { en: "Don't be so negative.", ru: "Не будь таким негативным.", transcription: "До́унт би со́у нэ́гэтив" },
  previous: { en: "In my previous job, I was a manager.", ru: "На моей предыдущей работе я был менеджером.", transcription: "Ин май при́виэс джо́б, ай уоз э мэ́нэджэр" },
  serious: { en: "This is a serious matter.", ru: "Это серьёзное дело.", transcription: "Зис из э си́риэс мэ́тэр" },
  political: { en: "The political situation is tense.", ru: "Политическая ситуация напряжённая.", transcription: "Зэ поли́тикэл ситуэ́йшн из тэ́нс" },
  legal: { en: "Is this legal in your country?", ru: "Это законно в вашей стране?", transcription: "Из зис ли́гэл ин ёр ка́нтри" },
  // Level 4
  mortgage: { en: "We took out a mortgage for the house.", ru: "Мы взяли ипотеку на дом.", transcription: "Уи тук а́ут э мо́ргидж фор зэ ха́ус" },
  negotiate: { en: "We need to negotiate a better deal.", ru: "Нам нужно договориться о лучших условиях.", transcription: "Уи ни́д ту нигоу́шиэйт э бэ́тэр ди́л" },
  leverage: { en: "Use your skills as leverage.", ru: "Используй свои навыки как рычаг.", transcription: "Юз ёр скилз эз лэ́вэридж" },
  dividend: { en: "The company paid a large dividend.", ru: "Компания выплатила большой дивиденд.", transcription: "Зэ ка́мпэни пэ́йд э ла́рдж ди́видэнд" },
  compound: { en: "Compound interest grows over time.", ru: "Сложный процент растёт со временем.", transcription: "Ко́мпаунд и́нтрэст гро́уз о́увэр тайм" },
  diligent: { en: "She is a diligent worker.", ru: "Она усердный работник.", transcription: "Ши из э ди́лиджэнт уо́ркэр" },
  efficient: { en: "This engine is very efficient.", ru: "Этот двигатель очень эффективный.", transcription: "Зис э́нджин из вэ́ри ифи́шэнт" },
  obstacle: { en: "Don't let obstacles stop you.", ru: "Не позволяй препятствиям остановить тебя.", transcription: "До́унт лэт о́бстэклз стоп ю" },
  venture: { en: "It was a risky business venture.", ru: "Это было рискованное предприятие.", transcription: "Ит уоз э ри́ски би́знис вэ́нчэр" },
  ambition: { en: "His ambition drives him forward.", ru: "Его амбиции движут им вперёд.", transcription: "Хиз эмби́шн дра́йвз хим фо́руэрд" },
  portfolio: { en: "Diversify your investment portfolio.", ru: "Диверсифицируйте инвестиционный портфель.", transcription: "Дайвё́рсифай ёр инвэ́стмэнт портфо́улиоу" },
  guarantee: { en: "There is no guarantee of success.", ru: "Нет гарантии успеха.", transcription: "Зэр из но́у гэрэнти́ ов саксэ́с" },
  inventory: { en: "We need to check the inventory.", ru: "Нам нужно проверить инвентарь.", transcription: "Уи ни́д ту чэк зэ и́нвэнтори" },
  liability: { en: "The company has many liabilities.", ru: "У компании много обязательств.", transcription: "Зэ ка́мпэни хэз мэ́ни лайэби́литиз" },
  insurance: { en: "Do you have health insurance?", ru: "У вас есть медицинская страховка?", transcription: "Ду ю хэ́в хэ́лс иншу́рэнс" },
  acknowledge: { en: "He acknowledged his mistake.", ru: "Он признал свою ошибку.", transcription: "Хи экно́лиджд хиз мистэ́йк" },
  accumulate: { en: "Wealth accumulates over time.", ru: "Богатство накапливается со временем.", transcription: "Уэ́лс экью́мьюлэйтс о́увэр тайм" },
  accompany: { en: "I will accompany you to the station.", ru: "Я провожу тебя до станции.", transcription: "Ай уил эка́мпэни ю ту зэ стэ́йшн" },
  accomplish: { en: "We accomplished our mission.", ru: "Мы выполнили свою миссию.", transcription: "Уи эко́мплишт а́уэр ми́шн" },
  anticipate: { en: "We anticipate strong growth.", ru: "Мы предвидим сильный рост.", transcription: "Уи энти́сипэйт строн гро́ус" },
  appreciate: { en: "I appreciate your help.", ru: "Я ценю вашу помощь.", transcription: "Ай эпри́шиэйт ёр хэ́лп" },
  circumstance: { en: "Under no circumstance should you lie.", ru: "Ни при каких обстоятельствах нельзя лгать.", transcription: "А́ндэр но́у сё́ркэмстэнс шуд ю ла́й" },
  collaborate: { en: "Let's collaborate on this project.", ru: "Давайте сотрудничать над этим проектом.", transcription: "Лэтс кола́борэйт он зис про́джект" },
  compensate: { en: "They will compensate for the damage.", ru: "Они компенсируют ущерб.", transcription: "Зэ́й уил ко́мпэнсэйт фор зэ дэ́мидж" },
  comprehensive: { en: "This is a comprehensive guide.", ru: "Это всестороннее руководство.", transcription: "Зис из э комприхэ́нсив га́йд" },
  concentrate: { en: "I can't concentrate with this noise.", ru: "Я не могу сосредоточиться из-за шума.", transcription: "Ай кант ко́нсэнтрэйт уиз зис но́йз" },
  consequently: { en: "He was late; consequently, he missed it.", ru: "Он опоздал; следовательно, он это пропустил.", transcription: "Хи уоз лэ́йт; ко́нсикуэнтли, хи мист ит" },
  contemporary: { en: "She studies contemporary art.", ru: "Она изучает современное искусство.", transcription: "Ши ста́диз кэнтэ́мпэрэри арт" },
  controversy: { en: "The decision caused controversy.", ru: "Решение вызвало полемику.", transcription: "Зэ диси́жн ко́зд ко́нтроверси" },
  demonstrate: { en: "Let me demonstrate how it works.", ru: "Позвольте продемонстрировать, как это работает.", transcription: "Лэт ми дэ́монстрэйт ха́у ит уо́ркс" },
  distinguish: { en: "It's hard to distinguish between them.", ru: "Трудно различить их.", transcription: "Итс хард ту дисти́нгуиш битуи́н зэм" },
  eliminate: { en: "We need to eliminate errors.", ru: "Нам нужно устранить ошибки.", transcription: "Уи ни́д ту или́минэйт э́рорз" },
  emphasize: { en: "I want to emphasize this point.", ru: "Я хочу подчеркнуть этот момент.", transcription: "Ай уо́нт ту э́мфэсайз зис по́йнт" },
  encounter: { en: "We encountered many problems.", ru: "Мы столкнулись со многими проблемами.", transcription: "Уи инка́унтэрд мэ́ни про́блэмз" },
  enormous: { en: "The building is enormous.", ru: "Здание огромное.", transcription: "Зэ би́лдин из ино́рмэс" },
  exaggerate: { en: "Don't exaggerate the problem.", ru: "Не преувеличивай проблему.", transcription: "До́унт игзэ́джэрэйт зэ про́блэм" },
  fascinating: { en: "The documentary was fascinating.", ru: "Документальный фильм был увлекательным.", transcription: "Зэ докьюмэ́нтри уоз фэ́сэнэйтин" },
  fundamental: { en: "This is a fundamental principle.", ru: "Это фундаментальный принцип.", transcription: "Зис из э фандэмэ́нтл при́нсипл" },
  hesitate: { en: "Don't hesitate to ask questions.", ru: "Не стесняйтесь задавать вопросы.", transcription: "До́унт хэ́зитэйт ту аск куэ́стшенз" },
  hypothesis: { en: "We need to test this hypothesis.", ru: "Нам нужно проверить эту гипотезу.", transcription: "Уи ни́д ту тэ́ст зис хайпо́сисис" },
  illustrate: { en: "Let me illustrate with an example.", ru: "Позвольте проиллюстрировать примером.", transcription: "Лэт ми и́лэстрэйт уиз эн игза́мпл" },
  implication: { en: "What are the implications of this?", ru: "Каковы последствия этого?", transcription: "Уо́т ар зэ импликэ́йшнз ов зис" },
  inevitable: { en: "Change is inevitable.", ru: "Перемены неизбежны.", transcription: "Чэ́йндж из инэ́витэбл" },
  initiative: { en: "She took the initiative.", ru: "Она проявила инициативу.", transcription: "Ши тук зэ ини́шэтив" },
  innovative: { en: "This is an innovative approach.", ru: "Это инновационный подход.", transcription: "Зис из эн и́ноувэтив эпро́уч" },
  investigate: { en: "The police will investigate.", ru: "Полиция будет расследовать.", transcription: "Зэ поли́с уил инвэ́стигэйт" },
  legitimate: { en: "This is a legitimate concern.", ru: "Это обоснованное беспокойство.", transcription: "Зис из э лэджи́тимит консё́рн" },
  manipulate: { en: "Don't try to manipulate people.", ru: "Не пытайся манипулировать людьми.", transcription: "До́унт тра́й ту мэни́пьюлэйт пи́пл" },
  manufacture: { en: "They manufacture electronics.", ru: "Они производят электронику.", transcription: "Зэ́й мэньюфэ́кчэр электро́никс" },
  obligation: { en: "You have no obligation to agree.", ru: "У вас нет обязательства соглашаться.", transcription: "Ю хэ́в но́у облигэ́йшн ту эгри́" },
  participate: { en: "Everyone should participate.", ru: "Все должны участвовать.", transcription: "Э́вриуан шуд парти́сипэйт" },
  perspective: { en: "Try to see it from my perspective.", ru: "Попробуй посмотреть с моей точки зрения.", transcription: "Тра́й ту си ит фром май пэрспэ́ктив" },
  phenomenon: { en: "This is a rare phenomenon.", ru: "Это редкий феномен.", transcription: "Зис из э рэ́р фэно́мэнон" },
  predominant: { en: "English is the predominant language.", ru: "Английский — преобладающий язык.", transcription: "И́нглиш из зэ придо́минэнт лэ́нгуидж" },
  preliminary: { en: "These are preliminary results.", ru: "Это предварительные результаты.", transcription: "Зи́з ар прили́минэри ризалтс" },
  privilege: { en: "It's a privilege to be here.", ru: "Это привилегия — быть здесь.", transcription: "Итс э при́вэлидж ту би хи́р" },
  prominent: { en: "He is a prominent scientist.", ru: "Он выдающийся учёный.", transcription: "Хи из э про́минэнт са́йэнтист" },
  proportion: { en: "A large proportion agreed.", ru: "Большая часть согласилась.", transcription: "Э ла́рдж пропо́ршн эгри́д" },
  reluctant: { en: "He was reluctant to speak.", ru: "Он неохотно говорил.", transcription: "Хи уоз рила́ктэнт ту спи́к" },
  reputation: { en: "She has an excellent reputation.", ru: "У неё отличная репутация.", transcription: "Ши хэ́з эн э́ксэлэнт рэпьютэ́йшн" },
  resignation: { en: "He submitted his resignation.", ru: "Он подал заявление об отставке.", transcription: "Хи сэбми́тид хиз рэзигнэ́йшн" },
  sophisticated: { en: "This is a sophisticated system.", ru: "Это утончённая система.", transcription: "Зис из э софи́стикэйтид си́стэм" },
  substantial: { en: "There was a substantial increase.", ru: "Было существенное увеличение.", transcription: "Зэр уоз э сэбстэ́ншл инкри́с" },
  supplement: { en: "Take vitamin supplements daily.", ru: "Принимайте витамины ежедневно.", transcription: "Тэ́йк ва́йтэмин са́плимэнтс дэ́йли" },
  surveillance: { en: "The area is under surveillance.", ru: "Территория находится под наблюдением.", transcription: "Зэ э́риэ из а́ндэр сёрвэ́йлэнс" },
  sympathy: { en: "I have sympathy for the victims.", ru: "Я сочувствую пострадавшим.", transcription: "Ай хэ́в си́мпэси фор зэ ви́ктимз" },
  tremendous: { en: "This is a tremendous achievement.", ru: "Это огромное достижение.", transcription: "Зис из э тримэ́ндэс эчи́вмэнт" },
  ultimately: { en: "Ultimately, you must decide.", ru: "В конечном итоге, решать тебе.", transcription: "А́лтимитли, ю маст диса́йд" },
  unprecedented: { en: "This growth is unprecedented.", ru: "Этот рост беспрецедентный.", transcription: "Зис гро́ус из анпрэ́сидэнтид" },
  vulnerable: { en: "Children are the most vulnerable.", ru: "Дети наиболее уязвимы.", transcription: "Чи́лдрэн ар зэ мо́уст ва́лнэрэбл" },
  widespread: { en: "The use of phones is widespread.", ru: "Использование телефонов широко распространено.", transcription: "Зэ юз ов фо́унз из уа́йдспрэд" },
  withdrawal: { en: "I made a withdrawal from the ATM.", ru: "Я снял деньги из банкомата.", transcription: "Ай мэ́йд э уиздро́уэл фром зэ эй-ти-э́м" },
  worthwhile: { en: "This project is worthwhile.", ru: "Этот проект стоящий.", transcription: "Зис про́джект из уо́рсуа́йл" },
  abundance: { en: "There is an abundance of food.", ru: "Еды в изобилии.", transcription: "Зэр из эн эба́ндэнс ов фу́д" },
  acquisition: { en: "The acquisition cost $1 million.", ru: "Приобретение стоило $1 миллион.", transcription: "Зэ эквизи́шн кост уан ми́лион до́лэрз" },
  adequate: { en: "The salary is adequate.", ru: "Зарплата адекватная.", transcription: "Зэ сэ́лэри из э́дэкуит" },
  advocate: { en: "She is an advocate for equality.", ru: "Она защитник равенства.", transcription: "Ши из эн э́двокит фор иква́лити" },
  aggregate: { en: "The aggregate data shows growth.", ru: "Совокупные данные показывают рост.", transcription: "Зэ э́григит дэ́йтэ шо́уз гро́ус" },
  allocate: { en: "We need to allocate resources.", ru: "Нам нужно распределить ресурсы.", transcription: "Уи ни́д ту э́локэйт рисо́рсиз" },
  ambiguous: { en: "The instructions are ambiguous.", ru: "Инструкции двусмысленные.", transcription: "Зэ инстра́кшнз ар эмби́гьюэс" },
  anonymous: { en: "The donor remained anonymous.", ru: "Донор остался анонимным.", transcription: "Зэ до́унор римэ́йнд эно́нимэс" },
  apparatus: { en: "The scientific apparatus is expensive.", ru: "Научный аппарат дорогой.", transcription: "Зэ сайэнти́фик эпэрэ́йтэс из икспэ́нсив" },
  arbitrary: { en: "The decision seems arbitrary.", ru: "Решение кажется произвольным.", transcription: "Зэ диси́жн си́мз а́рбитрэри" },
  authentic: { en: "This is an authentic painting.", ru: "Это подлинная картина.", transcription: "Зис из эн осэ́нтик пэ́йнтин" },
  bureaucracy: { en: "Bureaucracy slows everything down.", ru: "Бюрократия всё замедляет.", transcription: "Бюро́крэси сло́уз э́врисин да́ун" },
  commodity: { en: "Oil is a valuable commodity.", ru: "Нефть — ценный товар.", transcription: "Ойл из э вэ́лью-эбл комо́дити" },
  compatible: { en: "These devices are compatible.", ru: "Эти устройства совместимы.", transcription: "Зи́з дива́йсиз ар компэ́тибл" },
  // Level 5
  endeavor: { en: "We must endeavor to succeed.", ru: "Мы должны стремиться к успеху.", transcription: "Уи маст индэ́вэр ту сэкси́д" },
  flourish: { en: "The business began to flourish.", ru: "Бизнес начал процветать.", transcription: "Зэ би́знис бигэ́н ту фла́риш" },
  thrive: { en: "Plants thrive in sunlight.", ru: "Растения преуспевают на солнце.", transcription: "Плэ́нтс сра́йв ин са́нлайт" },
  fortune: { en: "He made a fortune in real estate.", ru: "Он сколотил состояние на недвижимости.", transcription: "Хи мэ́йд э фо́рчун ин ри́эл истэ́йт" },
  wealth: { en: "Wealth doesn't buy happiness.", ru: "Богатство не покупает счастье.", transcription: "Уэ́лс дазнт ба́й хэ́пинэс" },
  wisdom: { en: "With age comes wisdom.", ru: "С возрастом приходит мудрость.", transcription: "Уиз эйдж камз уи́здэм" },
  deadline: { en: "The deadline is next Friday.", ru: "Крайний срок — следующая пятница.", transcription: "Зэ дэ́длайн из нэкст фра́йдэй" },
  economy: { en: "The economy is recovering.", ru: "Экономика восстанавливается.", transcription: "Зэ ико́нэми из рика́вэрин" },
  purpose: { en: "What is the purpose of this meeting?", ru: "Какова цель этой встречи?", transcription: "Уо́т из зэ пё́рпэс ов зис ми́тин" },
  prosperity: { en: "The country enjoyed prosperity.", ru: "Страна наслаждалась процветанием.", transcription: "Зэ ка́нтри инджо́йд проспэ́рити" },
  resilience: { en: "Her resilience is admirable.", ru: "Её устойчивость восхищает.", transcription: "Хёр рэзи́лиэнс из эдма́йрэбл" },
  autonomous: { en: "The region became autonomous.", ru: "Регион стал автономным.", transcription: "Зэ ри́джэн бикэ́йм ото́нэмэс" },
  entrepreneur: { en: "She is a successful entrepreneur.", ru: "Она успешный предприниматель.", transcription: "Ши из э саксэ́сфул антрэпрэнё́р" },
  sustainable: { en: "We need sustainable energy.", ru: "Нам нужна устойчивая энергетика.", transcription: "Уи ни́д сэстэ́йнэбл э́нэрджи" },
  ambiguity: { en: "There is ambiguity in the text.", ru: "В тексте есть неоднозначность.", transcription: "Зэр из эмбигью́ити ин зэ тэкст" },
  benevolent: { en: "He is a benevolent leader.", ru: "Он благожелательный лидер.", transcription: "Хи из э бэнэ́волэнт ли́дэр" },
  catastrophe: { en: "The flood was a catastrophe.", ru: "Наводнение было катастрофой.", transcription: "Зэ флад уоз э кэтэ́строфи" },
  coherent: { en: "Present a coherent argument.", ru: "Представьте связный аргумент.", transcription: "Призэ́нт э коухи́рэнт а́ргьюмэнт" },
  commensurate: { en: "Salary commensurate with experience.", ru: "Зарплата соразмерна опыту.", transcription: "Сэ́лэри комэ́ншурит уиз икспи́риэнс" },
  compelling: { en: "She made a compelling argument.", ru: "Она привела убедительный аргумент.", transcription: "Ши мэ́йд э компэ́лин а́ргьюмэнт" },
  concession: { en: "Both sides made concessions.", ru: "Обе стороны пошли на уступки.", transcription: "Бо́ус сайдз мэ́йд консэ́шнз" },
  conducive: { en: "This environment is conducive to learning.", ru: "Эта среда способствует обучению.", transcription: "Зис инва́йрэнмэнт из кондью́сив ту лё́рнин" },
  consolidate: { en: "We need to consolidate our gains.", ru: "Нам нужно укрепить наши достижения.", transcription: "Уи ни́д ту консо́лидэйт а́уэр гэ́йнз" },
  contemplate: { en: "She sat and contemplated life.", ru: "Она сидела и созерцала жизнь.", transcription: "Ши сэт энд ко́нтэмплэйтид ла́йф" },
  contingency: { en: "We have a contingency plan.", ru: "У нас есть план на непредвиденный случай.", transcription: "Уи хэ́в э континджэ́нси плэ́н" },
  corroborate: { en: "The evidence corroborates his story.", ru: "Доказательства подтверждают его историю.", transcription: "Зэ э́видэнс коро́борэйтс хиз сто́ри" },
  culminate: { en: "The event culminated in a concert.", ru: "Мероприятие достигло кульминации концертом.", transcription: "Зэ ивэ́нт ка́лминэйтид ин э ко́нсэрт" },
  deficiency: { en: "He has a vitamin deficiency.", ru: "У него дефицит витаминов.", transcription: "Хи хэ́з э ва́йтэмин дифи́шэнси" },
  deliberate: { en: "It was a deliberate decision.", ru: "Это было умышленное решение.", transcription: "Ит уоз э дили́бэрит диси́жн" },
  deteriorate: { en: "His health began to deteriorate.", ru: "Его здоровье начало ухудшаться.", transcription: "Хиз хэ́лс бигэ́н ту дити́риэрэйт" },
  discrepancy: { en: "There is a discrepancy in the data.", ru: "В данных есть расхождение.", transcription: "Зэр из э дискрэ́пэнси ин зэ дэ́йтэ" },
  discretion: { en: "Use your own discretion.", ru: "Действуйте на своё усмотрение.", transcription: "Юз ёр о́ун дискрэ́шн" },
  disposition: { en: "She has a cheerful disposition.", ru: "У неё жизнерадостный нрав.", transcription: "Ши хэ́з э чи́рфул диспози́шн" },
  disseminate: { en: "We need to disseminate this information.", ru: "Нам нужно распространить эту информацию.", transcription: "Уи ни́д ту дисэ́минэйт зис инфэрмэ́йшн" },
  elaborate: { en: "Could you elaborate on that?", ru: "Можете ли вы подробнее рассказать об этом?", transcription: "Куд ю ила́борэйт он зэ́т" },
  elicit: { en: "The question elicited a response.", ru: "Вопрос вызвал реакцию.", transcription: "Зэ куэ́стшен или́ситид э риспо́нс" },
  eloquent: { en: "She gave an eloquent speech.", ru: "Она произнесла красноречивую речь.", transcription: "Ши гэ́йв эн э́локуэнт спи́ч" },
  encompass: { en: "The project encompasses many areas.", ru: "Проект охватывает много областей.", transcription: "Зэ про́джект инка́мпэсиз мэ́ни э́риэз" },
  endorse: { en: "I fully endorse this proposal.", ru: "Я полностью одобряю это предложение.", transcription: "Ай фу́ли индо́рс зис пропо́узл" },
  epitome: { en: "He is the epitome of kindness.", ru: "Он — воплощение доброты.", transcription: "Хи из зэ ипи́тэми ов ка́йнднэс" },
  equitable: { en: "We need an equitable solution.", ru: "Нам нужно справедливое решение.", transcription: "Уи ни́д эн э́куитэбл солю́шн" },
  erroneous: { en: "That conclusion is erroneous.", ru: "Этот вывод ошибочный.", transcription: "Зэ́т конклю́жн из иро́униэс" },
  exacerbate: { en: "The rain exacerbated the flooding.", ru: "Дождь обострил наводнение.", transcription: "Зэ рэ́йн игзэ́сэрбэйтид зэ фла́дин" },
  exemplify: { en: "This case exemplifies the problem.", ru: "Этот случай иллюстрирует проблему.", transcription: "Зис кэ́йс игзэ́мплифайз зэ про́блэм" },
  expedite: { en: "We need to expedite the process.", ru: "Нам нужно ускорить процесс.", transcription: "Уи ни́д ту э́кспэдайт зэ про́сэс" },
  feasible: { en: "Is this plan feasible?", ru: "Осуществим ли этот план?", transcription: "Из зис плэ́н фи́зибл" },
  formidable: { en: "She is a formidable opponent.", ru: "Она грозный противник.", transcription: "Ши из э фо́рмидэбл опо́унэнт" },
  gratitude: { en: "I express my gratitude to you.", ru: "Я выражаю вам благодарность.", transcription: "Ай икспрэ́с май грэ́титьюд ту ю" },
  gregarious: { en: "He is a gregarious person.", ru: "Он общительный человек.", transcription: "Хи из э григэ́риэс пё́рсн" },
  hierarchy: { en: "The company has a strict hierarchy.", ru: "В компании строгая иерархия.", transcription: "Зэ ка́мпэни хэ́з э стрикт ха́йэрарки" },
  impeccable: { en: "Her manners are impeccable.", ru: "Её манеры безупречны.", transcription: "Хёр мэ́нэрз ар импэ́кэбл" },
  imperative: { en: "It is imperative to act now.", ru: "Необходимо действовать сейчас.", transcription: "Ит из импэ́рэтив ту экт на́у" },
  inadvertent: { en: "It was an inadvertent mistake.", ru: "Это была непреднамеренная ошибка.", transcription: "Ит уоз эн инэдвё́ртэнт мистэ́йк" },
  indispensable: { en: "She is indispensable to the team.", ru: "Она незаменима для команды.", transcription: "Ши из индиспэ́нсэбл ту зэ ти́м" },
  infrastructure: { en: "The infrastructure needs repair.", ru: "Инфраструктура нуждается в ремонте.", transcription: "Зэ и́нфрэстракчэр ни́дз рипэ́р" },
  inherent: { en: "Risk is inherent in business.", ru: "Риск присущ бизнесу.", transcription: "Риск из инхи́рэнт ин би́знис" },
  jurisdiction: { en: "This falls under our jurisdiction.", ru: "Это входит в нашу юрисдикцию.", transcription: "Зис фо́лз а́ндэр а́уэр джуэрисди́кшн" },
  lucrative: { en: "It was a lucrative deal.", ru: "Это была прибыльная сделка.", transcription: "Ит уоз э лю́крэтив ди́л" },
  meticulous: { en: "He is meticulous in his work.", ru: "Он скрупулёзен в работе.", transcription: "Хи из мэти́кьюлэс ин хиз уо́рк" },
  mitigate: { en: "We must mitigate the risks.", ru: "Мы должны смягчить риски.", transcription: "Уи маст ми́тигэйт зэ рискс" },
  nuance: { en: "Every nuance matters here.", ru: "Здесь важен каждый нюанс.", transcription: "Э́ври нью́анс мэ́тэрз хи́р" },
  obsolete: { en: "This technology is obsolete.", ru: "Эта технология устарела.", transcription: "Зис тэкно́лоджи из о́бсоли́т" },
  paradigm: { en: "We need a new paradigm.", ru: "Нам нужна новая парадигма.", transcription: "Уи ни́д э нью пэ́рэдайм" },
  paramount: { en: "Safety is of paramount importance.", ru: "Безопасность имеет первостепенное значение.", transcription: "Сэ́йфти из ов пэ́рэмаунт импо́ртэнс" },
  perpetuate: { en: "Don't perpetuate these myths.", ru: "Не увековечивайте эти мифы.", transcription: "До́унт пэрпэ́чуэйт зи́з мисс" },
  pragmatic: { en: "Take a pragmatic approach.", ru: "Используй прагматичный подход.", transcription: "Тэ́йк э прэгмэ́тик эпро́уч" },
  precarious: { en: "His financial situation is precarious.", ru: "Его финансовое положение ненадёжное.", transcription: "Хиз файнэ́ншл ситуэ́йшн из прикэ́риэс" },
  precedent: { en: "This sets a dangerous precedent.", ru: "Это создаёт опасный прецедент.", transcription: "Зис сэтс э дэ́йнджэрэс прэ́сидэнт" },
  profound: { en: "The book had a profound effect on me.", ru: "Книга оказала на меня глубокое влияние.", transcription: "Зэ бук хэ́д э профа́унд ифэ́кт он ми" },
  proliferate: { en: "Fake news continues to proliferate.", ru: "Фейковые новости продолжают распространяться.", transcription: "Фэ́йк ньюз конти́ньюз ту проли́фэрэйт" },
  propensity: { en: "He has a propensity for risk.", ru: "У него склонность к риску.", transcription: "Хи хэ́з э пропэ́нсити фор риск" },
  reconcile: { en: "They tried to reconcile their differences.", ru: "Они попытались примирить свои разногласия.", transcription: "Зэ́й тра́йд ту рэ́кэнсайл зэр ди́фрэнсиз" },
  redundant: { en: "This information is redundant.", ru: "Эта информация избыточна.", transcription: "Зис инфэрмэ́йшн из рида́ндэнт" },
  repercussion: { en: "There will be serious repercussions.", ru: "Будут серьёзные последствия.", transcription: "Зэр уил би си́риэс ри́пэркашнз" },
  scrutinize: { en: "The report was scrutinized carefully.", ru: "Отчёт был тщательно изучен.", transcription: "Зэ рипо́рт уоз скру́тинайзд кэ́рфули" },
  spontaneous: { en: "It was a spontaneous decision.", ru: "Это было спонтанное решение.", transcription: "Ит уоз э спонтэ́йниэс диси́жн" },
  stipulate: { en: "The contract stipulates the terms.", ru: "Контракт оговаривает условия.", transcription: "Зэ ко́нтрэкт сти́пьюлэйтс зэ тёрмз" },
  stringent: { en: "They have stringent safety rules.", ru: "У них строгие правила безопасности.", transcription: "Зэ́й хэ́в стри́нджэнт сэ́йфти ру́лз" },
  superfluous: { en: "Remove all superfluous details.", ru: "Удалите все излишние детали.", transcription: "Риму́в ол суэпё́рфлуэс дитэ́йлз" },
  tangible: { en: "We need tangible results.", ru: "Нам нужны ощутимые результаты.", transcription: "Уи ни́д тэ́нджибл ризалтс" },
  tenacious: { en: "She is a tenacious fighter.", ru: "Она упорный борец.", transcription: "Ши из э тэнэ́йшэс фа́йтэр" },
  ubiquitous: { en: "Smartphones are ubiquitous today.", ru: "Смартфоны сегодня вездесущи.", transcription: "Сма́ртфоунз ар юби́куитэс тудэ́й" },
  unilateral: { en: "A unilateral decision was made.", ru: "Было принято одностороннее решение.", transcription: "Э юнилэ́тэрэл диси́жн уоз мэ́йд" },
  versatile: { en: "He is a versatile musician.", ru: "Он универсальный музыкант.", transcription: "Хи из э вё́рсэтайл мьюзи́шн" },
  vindicate: { en: "The evidence vindicated him.", ru: "Доказательства оправдали его.", transcription: "Зэ э́видэнс ви́ндикэйтид хим" },
  volatile: { en: "The market is very volatile.", ru: "Рынок очень нестабильный.", transcription: "Зэ ма́ркит из вэ́ри во́лэтайл" },
  warranted: { en: "His concern is warranted.", ru: "Его беспокойство оправдано.", transcription: "Хиз консё́рн из уо́рэнтид" },
  // Level 6
  aberration: { en: "This behavior is an aberration.", ru: "Это поведение — отклонение от нормы.", transcription: "Зис бихэ́йвиэр из эн эбэрэ́йшн" },
  abscond: { en: "The thief absconded with the money.", ru: "Вор скрылся с деньгами.", transcription: "Зэ си́ф эбско́ндид уиз зэ ма́ни" },
  accolade: { en: "She received many accolades.", ru: "Она получила много наград.", transcription: "Ши риси́вд мэ́ни э́колэйдз" },
  acrimony: { en: "The debate was full of acrimony.", ru: "Дебаты были полны ожесточённости.", transcription: "Зэ дибэ́йт уоз фул ов э́кримони" },
  admonish: { en: "The teacher admonished the student.", ru: "Учитель предостерёг ученика.", transcription: "Зэ ти́чэр эдмо́ништ зэ стью́дэнт" },
  adversity: { en: "She overcame great adversity.", ru: "Она преодолела большие невзгоды.", transcription: "Ши оувэркэ́йм грэ́йт эдвё́рсити" },
  affinity: { en: "He has an affinity for music.", ru: "У него близость к музыке.", transcription: "Хи хэ́з эн эфи́нити фор мью́зик" },
  alleviate: { en: "Medicine can alleviate pain.", ru: "Лекарство может облегчить боль.", transcription: "Мэ́дисин кэн эли́виэйт пэ́йн" },
  amalgamate: { en: "The companies amalgamated.", ru: "Компании объединились.", transcription: "Зэ ка́мпэниз эмэ́лгэмэйтид" },
  ameliorate: { en: "We must ameliorate the situation.", ru: "Мы должны улучшить ситуацию.", transcription: "Уи маст эми́лиэрэйт зэ ситуэ́йшн" },
  anomaly: { en: "Scientists discovered an anomaly.", ru: "Учёные обнаружили аномалию.", transcription: "Са́йэнтистс диска́вэрд эн эно́мэли" },
  antithesis: { en: "He is the antithesis of his brother.", ru: "Он — полная противоположность брату.", transcription: "Хи из зэ энти́сэсис ов хиз бра́зэр" },
  apprehend: { en: "The police apprehended the suspect.", ru: "Полиция задержала подозреваемого.", transcription: "Зэ поли́с эприхэ́ндид зэ саспэ́кт" },
  auspicious: { en: "It was an auspicious beginning.", ru: "Это было благоприятное начало.", transcription: "Ит уоз эн оспи́шэс биги́нин" },
  belligerent: { en: "His belligerent attitude caused problems.", ru: "Его враждебное отношение создало проблемы.", transcription: "Хиз бэли́джэрэнт э́титьюд ко́зд про́блэмз" },
  cacophony: { en: "The streets were filled with cacophony.", ru: "Улицы были наполнены какофонией.", transcription: "Зэ стри́тс уэр филд уиз кэко́фони" },
  capitulate: { en: "They refused to capitulate.", ru: "Они отказались капитулировать.", transcription: "Зэ́й рифью́зд ту кэпи́чулэйт" },
  clandestine: { en: "They held a clandestine meeting.", ru: "Они провели тайную встречу.", transcription: "Зэ́й хэ́лд э клэндэ́стин ми́тин" },
  coalesce: { en: "The ideas coalesced into a plan.", ru: "Идеи слились в план.", transcription: "Зэ айди́эз коуэлэ́ст и́нту э плэ́н" },
  cognizant: { en: "Be cognizant of the risks.", ru: "Будьте осведомлены о рисках.", transcription: "Би ко́гнизэнт ов зэ рискс" },
  complacent: { en: "Don't become complacent.", ru: "Не становись самодовольным.", transcription: "До́унт бика́м компле́йсэнт" },
  concomitant: { en: "Growth and concomitant challenges.", ru: "Рост и сопутствующие трудности.", transcription: "Гро́ус энд конко́митэнт чэ́линджиз" },
  confiscate: { en: "The police confiscated the drugs.", ru: "Полиция конфисковала наркотики.", transcription: "Зэ поли́с ко́нфискэйтид зэ драгз" },
  consternation: { en: "The news caused consternation.", ru: "Новость вызвала замешательство.", transcription: "Зэ ньюз ко́зд констэрнэ́йшн" },
  contentious: { en: "This is a contentious issue.", ru: "Это спорный вопрос.", transcription: "Зис из э контэ́ншэс и́шью" },
  conundrum: { en: "We face a difficult conundrum.", ru: "Мы столкнулись со сложной головоломкой.", transcription: "Уи фэ́йс э ди́фикэлт кона́ндрэм" },
  delineate: { en: "The report delineates the boundaries.", ru: "Отчёт очерчивает границы.", transcription: "Зэ рипо́рт дили́ниэйтс зэ ба́ундэриз" },
  denigrate: { en: "Don't denigrate other people's work.", ru: "Не очерняйте работу других людей.", transcription: "До́унт дэ́нигрэйт а́зэр пи́плз уо́рк" },
  dichotomy: { en: "There is a dichotomy between theory and practice.", ru: "Существует дихотомия между теорией и практикой.", transcription: "Зэр из э дайко́тэми битуи́н си́эри энд прэ́ктис" },
  dilapidated: { en: "The building was old and dilapidated.", ru: "Здание было старым и ветхим.", transcription: "Зэ би́лдин уоз о́улд энд дилэ́пидэйтид" },
  disparate: { en: "The results were quite disparate.", ru: "Результаты были довольно несоизмеримы.", transcription: "Зэ ризалтс уэр куа́йт ди́спэрит" },
  ebullient: { en: "She was ebullient after winning.", ru: "Она была в восторге после победы.", transcription: "Ши уоз ибу́лиэнт а́фтэр уи́нин" },
  efficacy: { en: "The efficacy of the drug was proven.", ru: "Действенность лекарства была доказана.", transcription: "Зэ э́фикэси ов зэ драг уоз пру́вэн" },
  egregious: { en: "That was an egregious error.", ru: "Это была вопиющая ошибка.", transcription: "Зэ́т уоз эн игри́джэс э́рор" },
  elucidate: { en: "Please elucidate your point.", ru: "Пожалуйста, разъясните вашу мысль.", transcription: "Пли́з илю́сидэйт ёр по́йнт" },
  emanate: { en: "Light emanated from the window.", ru: "Свет исходил из окна.", transcription: "Лайт э́мэнэйтид фром зэ уи́ндоу" },
  enervate: { en: "The heat enervated everyone.", ru: "Жара ослабила всех.", transcription: "Зэ хи́т э́нэрвэйтид э́вриуан" },
  enigmatic: { en: "She gave an enigmatic smile.", ru: "Она загадочно улыбнулась.", transcription: "Ши гэ́йв эн энигмэ́тик сма́йл" },
  ephemeral: { en: "Fame can be ephemeral.", ru: "Слава может быть мимолётной.", transcription: "Фэ́йм кэн би ифэ́мэрэл" },
  esoteric: { en: "The topic is quite esoteric.", ru: "Тема довольно эзотерическая.", transcription: "Зэ то́пик из куа́йт эсотэ́рик" },
  exonerate: { en: "New evidence exonerated him.", ru: "Новые доказательства оправдали его.", transcription: "Нью э́видэнс игзо́нэрэйтид хим" },
  extraneous: { en: "Remove extraneous information.", ru: "Удалите постороннюю информацию.", transcription: "Риму́в икстрэ́йниэс инфэрмэ́йшн" },
  facetious: { en: "He was being facetious.", ru: "Он шутил.", transcription: "Хи уоз би́ин фэси́шэс" },
  fallacious: { en: "Your argument is fallacious.", ru: "Ваш аргумент ошибочный.", transcription: "Ёр а́ргьюмэнт из фэлэ́йшэс" },
  fastidious: { en: "She is fastidious about cleanliness.", ru: "Она привередлива в чистоте.", transcription: "Ши из фэсти́диэс эба́ут клэ́нлинис" },
  gratuitous: { en: "The violence was gratuitous.", ru: "Насилие было безвозмездным.", transcription: "Зэ ва́йолэнс уоз грэтью́итэс" },
  harbinger: { en: "The bird is a harbinger of spring.", ru: "Птица — предвестник весны.", transcription: "Зэ бёрд из э ха́рбинджэр ов спри́н" },
  idiosyncrasy: { en: "Everyone has their idiosyncrasies.", ru: "У каждого свои особенности.", transcription: "Э́вриуан хэ́з зэр идиоси́нкрэсиз" },
  ignominious: { en: "It was an ignominious defeat.", ru: "Это было позорное поражение.", transcription: "Ит уоз эн игноми́ниэс дифи́т" },
  immutable: { en: "The laws of physics are immutable.", ru: "Законы физики неизменны.", transcription: "Зэ ло́з ов фи́зикс ар имью́тэбл" },
  impervious: { en: "He seemed impervious to criticism.", ru: "Он казался невосприимчивым к критике.", transcription: "Хи си́мд импё́рвиэс ту кри́тисизм" },
  incorrigible: { en: "He is an incorrigible optimist.", ru: "Он неисправимый оптимист.", transcription: "Хи из эн инко́риджибл о́птимист" },
  indelible: { en: "It left an indelible impression.", ru: "Это оставило неизгладимое впечатление.", transcription: "Ит лэ́фт эн индэ́либл импрэ́шн" },
  ineffable: { en: "The beauty was ineffable.", ru: "Красота была невыразимой.", transcription: "Зэ бью́ти уоз инэ́фэбл" },
  inscrutable: { en: "His expression was inscrutable.", ru: "Его выражение было непостижимым.", transcription: "Хиз икспрэ́шн уоз инскру́тэбл" },
  intransigent: { en: "The government remained intransigent.", ru: "Правительство оставалось непреклонным.", transcription: "Зэ га́вэрнмэнт римэ́йнд интрэ́нсиджэнт" },
  juxtapose: { en: "The artist juxtaposed old and new.", ru: "Художник сопоставил старое и новое.", transcription: "Зэ а́ртист джакстэпо́узд о́улд энд нью" },
  magnanimous: { en: "He was magnanimous in victory.", ru: "Он был великодушен в победе.", transcription: "Хи уоз мэгнэ́нимэс ин ви́ктори" },
  malfeasance: { en: "He was accused of malfeasance.", ru: "Его обвинили в правонарушении.", transcription: "Хи уоз экью́зд ов мэлфи́зэнс" },
  nefarious: { en: "They uncovered his nefarious plot.", ru: "Они раскрыли его гнусный заговор.", transcription: "Зэ́й анка́вэрд хиз нифэ́риэс плот" },
  obfuscate: { en: "Don't obfuscate the truth.", ru: "Не запутывайте правду.", transcription: "До́унт о́бфаскэйт зэ тру́с" },
  obsequious: { en: "His obsequious behavior annoyed everyone.", ru: "Его подобострастное поведение раздражало всех.", transcription: "Хиз обси́куиэс бихэ́йвиэр эно́йд э́вриуан" },
  onerous: { en: "The task was onerous.", ru: "Задача была обременительной.", transcription: "Зэ таск уоз о́нэрэс" },
  opulence: { en: "The palace displayed great opulence.", ru: "Дворец демонстрировал большую роскошь.", transcription: "Зэ пэ́лис дисплэ́йд грэ́йт о́пьюлэнс" },
  ostensible: { en: "The ostensible reason was different.", ru: "Мнимая причина была другой.", transcription: "Зэ остэ́нсибл ри́зн уоз ди́фрэнт" },
  panacea: { en: "There is no panacea for poverty.", ru: "Нет панацеи от бедности.", transcription: "Зэр из но́у пэнэси́э фор по́вэрти" },
  perfunctory: { en: "He gave a perfunctory nod.", ru: "Он формально кивнул.", transcription: "Хи гэ́йв э пэрфа́нктори нод" },
  pernicious: { en: "Smoking has pernicious effects.", ru: "Курение имеет пагубные последствия.", transcription: "Смо́укин хэ́з пэрни́шэс ифэ́ктс" },
  perspicacious: { en: "She is a perspicacious observer.", ru: "Она проницательный наблюдатель.", transcription: "Ши из э пёрспикэ́йшэс обзё́рвэр" },
  pertinacious: { en: "He was pertinacious in his efforts.", ru: "Он был упорен в своих усилиях.", transcription: "Хи уоз пёртинэ́йшэс ин хиз э́фортс" },
  plethora: { en: "There is a plethora of options.", ru: "Существует изобилие вариантов.", transcription: "Зэр из э плэ́сорэ ов о́пшнз" },
  prescient: { en: "His prediction was prescient.", ru: "Его предсказание было предвидящим.", transcription: "Хиз приди́кшн уоз прэ́шиэнт" },
  prevaricate: { en: "Stop prevaricating and answer.", ru: "Хватит уклоняться, отвечай.", transcription: "Стоп привэ́рикэйтин энд а́нсэр" },
  propitiate: { en: "He tried to propitiate the gods.", ru: "Он пытался умилостивить богов.", transcription: "Хи тра́йд ту пропи́шиэйт зэ годз" },
  quintessential: { en: "This is the quintessential example.", ru: "Это типичный пример.", transcription: "Зис из зэ куинтэсэ́ншл игза́мпл" },
  recalcitrant: { en: "The recalcitrant child refused.", ru: "Непокорный ребёнок отказался.", transcription: "Зэ рикэ́лситрэнт ча́йлд рифью́зд" },
  relinquish: { en: "He relinquished his position.", ru: "Он отказался от своей должности.", transcription: "Хи рили́нкуишт хиз пози́шн" },
  reprehensible: { en: "Such behavior is reprehensible.", ru: "Такое поведение предосудительно.", transcription: "Сач бихэ́йвиэр из рэприхэ́нсибл" },
  sagacious: { en: "The sagacious leader made wise decisions.", ru: "Проницательный лидер принимал мудрые решения.", transcription: "Зэ сэгэ́йшэс ли́дэр мэ́йд уайз диси́жнз" },
  sanguine: { en: "She remained sanguine about the future.", ru: "Она оставалась оптимистичной в отношении будущего.", transcription: "Ши римэ́йнд сэ́нгуин эба́ут зэ фью́чэр" },
  surreptitious: { en: "He took a surreptitious glance.", ru: "Он бросил тайный взгляд.", transcription: "Хи тук э сэрэпти́шэс гла́нс" },
  trepidation: { en: "She felt trepidation before the exam.", ru: "Она чувствовала трепет перед экзаменом.", transcription: "Ши фэ́лт трэпидэ́йшн бифо́р зэ игзэ́м" },
  untenable: { en: "His position became untenable.", ru: "Его позиция стала несостоятельной.", transcription: "Хиз пози́шн бикэ́йм антэ́нэбл" },
  vicissitude: { en: "Life is full of vicissitudes.", ru: "Жизнь полна превратностей.", transcription: "Лайф из фул ов виси́ситьюдз" },
  zealous: { en: "He is a zealous supporter.", ru: "Он ревностный сторонник.", transcription: "Хи из э зэ́лэс сэпо́ртэр" },
  acumen: { en: "She has great business acumen.", ru: "У неё большая деловая проницательность.", transcription: "Ши хэ́з грэ́йт би́знис э́кьюмэн" },
  assuage: { en: "Nothing could assuage his grief.", ru: "Ничто не могло утолить его горе.", transcription: "На́син куд эсуэ́йдж хиз гри́ф" },
  chicanery: { en: "Political chicanery is common.", ru: "Политическое крючкотворство распространено.", transcription: "Поли́тикэл шикэ́йнэри из ко́мэн" },
  circumspect: { en: "Be circumspect in your dealings.", ru: "Будьте осмотрительны в своих делах.", transcription: "Би сё́ркэмспэкт ин ёр ди́линз" },
  colloquial: { en: "Use colloquial language in speech.", ru: "Используйте разговорный язык в речи.", transcription: "Юз коло́укуиэл лэ́нгуидж ин спи́ч" },
  duplicity: { en: "His duplicity was discovered.", ru: "Его двуличность была обнаружена.", transcription: "Хиз дьюпли́сити уоз диска́вэрд" },
  excoriate: { en: "The critics excoriated the film.", ru: "Критики осудили фильм.", transcription: "Зэ кри́тикс экско́риэйтид зэ филм" },
  grandiloquent: { en: "His grandiloquent speech bored everyone.", ru: "Его напыщенная речь наскучила всем.", transcription: "Хиз грэнди́локуэнт спи́ч бо́рд э́вриуан" },
  impetuous: { en: "His impetuous nature caused trouble.", ru: "Его порывистая натура создавала проблемы.", transcription: "Хиз импэ́чуэс нэ́йчэр ко́зд тра́бл" },
  inchoate: { en: "The plan was still inchoate.", ru: "План был ещё в зачаточном состоянии.", transcription: "Зэ плэ́н уоз стил инко́уит" },
  laconic: { en: "He gave a laconic reply.", ru: "Он дал лаконичный ответ.", transcription: "Хи гэ́йв э лэко́ник рипла́й" },
  loquacious: { en: "She is very loquacious.", ru: "Она очень болтлива.", transcription: "Ши из вэ́ри локуэ́йшэс" },
};

// TO BE examples - imported from separate data file for all words
import { TO_BE_EXAMPLES_ALL } from "@/data/toBeExamplesAll";
const WORD_TO_BE_EXAMPLES = TO_BE_EXAMPLES_ALL;

const EnglishWords = () => {
  const { t, learnedWords, markWordLearned, unmarkWordLearned, passedExams, markExamPassed } = useFinance();
  const [expandedLevel, setExpandedLevel] = useState<number | null>(null);
  const [showChart, setShowChart] = useState(false);
  const [showLesson, setShowLesson] = useState(false);
  const [expandedExample, setExpandedExample] = useState<string | null>(null);
  const [examState, setExamState] = useState<{
    level: number;
    batchIndex: number;
    questions: ExamQuestion[];
    currentQ: number;
    score: number;
    answered: number | null;
    finished: boolean;
  } | null>(null);

  const speakWord = useCallback(async (word: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const fileName = `${word.toLowerCase().replace(/[^a-z0-9]/g, "_")}.mp3`;
    const storageUrl = `${supabaseUrl}/storage/v1/object/public/audio/${fileName}`;

    // Try playing from Storage cache first
    try {
      const audio = new Audio(storageUrl);
      await audio.play();
      return;
    } catch {
      // Not cached yet, call edge function to generate & cache
    }

    try {
      const res = await fetch(`${supabaseUrl}/functions/v1/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word }),
      });
      const data = await res.json();
      if (data?.url) {
        const audio = new Audio(data.url);
        audio.play().catch(() => {});
        return;
      }
    } catch {
      // Edge function failed, use direct TTS fallback
    }

    // Final fallback: Web Speech API or Google TTS direct
    try {
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = "en-US";
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    } catch {
      const audio = new Audio(`https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(word)}&tl=en&client=tw-ob`);
      audio.play().catch(() => {});
    }
  }, []);

  const levels = [1, 2, 3, 4, 5, 6];

  const levelNames: Record<number, { ru: string; en: string }> = {
    1: { ru: "Базовый", en: "Basic" },
    2: { ru: "Элементарный", en: "Elementary" },
    3: { ru: "Средний", en: "Intermediate" },
    4: { ru: "Выше среднего", en: "Upper Intermediate" },
    5: { ru: "Продвинутый", en: "Advanced" },
    6: { ru: "Мастерство", en: "Mastery" },
  };

  const wordsByLevel = useMemo(() => {
    const map: Record<number, Word[]> = {};
    levels.forEach(l => { map[l] = WORD_BANK.filter(w => w.level === l); });
    return map;
  }, []);

  const learnedCount = learnedWords.length;
  const totalCount = WORD_BANK.length;

  const getUnlockedCount = useCallback((level: number) => {
    const words = wordsByLevel[level] || [];
    const totalBatches = Math.ceil(words.length / BATCH_SIZE);
    let unlocked = BATCH_SIZE; // first batch always unlocked
    for (let i = 0; i < totalBatches - 1; i++) {
      const examKey = `${level}-${i}`;
      if (passedExams.includes(examKey)) {
        unlocked += BATCH_SIZE;
      } else {
        break;
      }
    }
    return Math.min(unlocked, words.length);
  }, [wordsByLevel, passedExams]);

  const getBatchLearnedCount = useCallback((level: number, batchIndex: number) => {
    const words = wordsByLevel[level] || [];
    const start = batchIndex * BATCH_SIZE;
    const end = Math.min(start + BATCH_SIZE, words.length);
    const batch = words.slice(start, end);
    return batch.filter(w => learnedWords.includes(w.en)).length;
  }, [wordsByLevel, learnedWords]);

  const getLevelProgress = (level: number) => {
    const words = wordsByLevel[level] || [];
    const learned = words.filter(w => learnedWords.includes(w.en)).length;
    return { learned, total: words.length, pct: words.length > 0 ? (learned / words.length) * 100 : 0 };
  };

  const startExam = (level: number, batchIndex: number) => {
    const words = wordsByLevel[level] || [];
    const start = batchIndex * BATCH_SIZE;
    const end = Math.min(start + BATCH_SIZE, words.length);
    const batchWords = words.slice(start, end);
    const questions = generateExamQuestions(batchWords, WORD_BANK, level);
    setExamState({
      level,
      batchIndex,
      questions,
      currentQ: 0,
      score: 0,
      answered: null,
      finished: false,
    });
  };

  const handleExamAnswer = (optionIndex: number) => {
    if (!examState || examState.answered !== null) return;
    const isCorrect = optionIndex === examState.questions[examState.currentQ].correctIndex;
    setExamState(prev => prev ? { ...prev, answered: optionIndex, score: isCorrect ? prev.score + 1 : prev.score } : null);
  };

  const handleExamNext = () => {
    if (!examState) return;
    if (examState.currentQ + 1 >= examState.questions.length) {
      const passThreshold = Math.ceil(examState.questions.length * 0.6);
      if (examState.score >= passThreshold) {
        markExamPassed(`${examState.level}-${examState.batchIndex}`);
      }
      setExamState(prev => prev ? { ...prev, finished: true } : null);
    } else {
      setExamState(prev => prev ? { ...prev, currentQ: prev.currentQ + 1, answered: null } : null);
    }
  };

  // Exam modal
  if (examState) {
    const { questions, currentQ, score, answered, finished, level, batchIndex } = examState;
    const passThreshold = Math.ceil(questions.length * 0.6);
    const passed = score >= passThreshold;

    if (finished) {
      return (
        <div className="px-5 pt-12 pb-24 max-w-md mx-auto">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card-glass p-6 text-center space-y-4">
            {passed ? (
              <>
                <Trophy size={48} className="text-primary mx-auto" />
                <h2 className="text-xl font-bold text-foreground">{t("🎉 Экзамен сдан!", "🎉 Exam Passed!")}</h2>
                <p className="text-muted-foreground">{t(`Правильных ответов: ${score} из ${questions.length}`, `Correct answers: ${score} of ${questions.length}`)}</p>
                <p className="text-sm text-primary font-semibold">{t("Следующие 10 слов разблокированы!", "Next 10 words unlocked!")}</p>
              </>
            ) : (
              <>
                <X size={48} className="text-destructive mx-auto" />
                <h2 className="text-xl font-bold text-foreground">{t("Попробуйте ещё раз", "Try Again")}</h2>
                <p className="text-muted-foreground">{t(`Правильных ответов: ${score} из ${questions.length}. Нужно минимум ${passThreshold}.`, `Correct answers: ${score} of ${questions.length}. Need at least ${passThreshold}.`)}</p>
              </>
            )}
            <div className="flex gap-2 justify-center">
              {!passed && (
                <Button onClick={() => startExam(level, batchIndex)} variant="default" size="sm">
                  {t("Повторить", "Retry")}
                </Button>
              )}
              <Button onClick={() => setExamState(null)} variant="outline" size="sm">
                {t("Назад", "Back")}
              </Button>
            </div>
          </motion.div>
        </div>
      );
    }

    const q = questions[currentQ];
    return (
      <div className="px-5 pt-12 pb-24 max-w-md mx-auto">
        <motion.div initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} key={currentQ} className="card-glass p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground font-bold">{t("Экзамен", "Exam")} — {currentQ + 1}/{questions.length}</span>
            <button onClick={() => setExamState(null)} className="text-muted-foreground"><X size={18} /></button>
          </div>
          <div className="text-center py-4">
            <p className="text-xs text-muted-foreground mb-1">{t("Переведите слово:", "Translate the word:")}</p>
            <p className="text-2xl font-bold text-foreground">{q.word.en}</p>
            <p className="text-xs text-primary font-mono mt-1">{q.word.transcription}</p>
          </div>
          <div className="space-y-2">
            {q.options.map((opt, i) => {
              let bg = "bg-secondary/50 hover:bg-secondary";
              if (answered !== null) {
                if (i === q.correctIndex) bg = "bg-primary/20 border-primary";
                else if (i === answered && i !== q.correctIndex) bg = "bg-destructive/20 border-destructive";
              }
              return (
                <button key={i} onClick={() => handleExamAnswer(i)} disabled={answered !== null}
                  className={`w-full p-3 rounded-xl text-left text-sm font-medium text-foreground border border-transparent transition-all ${bg}`}>
                  {opt}
                </button>
              );
            })}
          </div>
          {answered !== null && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <Button onClick={handleExamNext} className="w-full" size="sm">
                {currentQ + 1 >= questions.length ? t("Результат", "Result") : t("Далее", "Next")}
              </Button>
            </motion.div>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t("Английский", "English")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t(`Изучено ${learnedCount} из ${totalCount}`, `Learned ${learnedCount} of ${totalCount}`)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const headers = [t("Слово", "Word"), t("Перевод", "Translation"), t("Транскрипция", "Transcription"), t("Уровень", "Level"), t("Выучено", "Learned")];
              const rows = WORD_BANK.map((w) => [
                w.en,
                w.ru,
                w.transcription,
                w.level,
                learnedWords.includes(w.en) ? t("Да", "Yes") : t("Нет", "No"),
              ]);
              downloadCsv("english_words.csv", headers, rows);
            }}
            className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-colors"
            title={t("Экспорт в CSV", "Export CSV")}
          >
            <Download size={16} />
          </button>
          <div className="p-2 rounded-xl bg-secondary text-muted-foreground"><BookOpen size={20} /></div>
        </div>
      </div>

      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(learnedCount / totalCount) * 100}%` }} />
      </div>



      <motion.div className="card-glass overflow-hidden">
        <button onClick={() => setShowLesson(!showLesson)}
          className="w-full p-4 flex items-center justify-between text-left">
          <div className="flex items-center gap-2">
            <span className="text-lg">📖</span>
            <div>
              <p className="text-sm font-bold text-foreground">{t(TO_BE_LESSON.title, TO_BE_LESSON.titleEn)}</p>
              <p className="text-[10px] text-muted-foreground">{t("Подробный урок грамматики", "Detailed Grammar Lesson")}</p>
            </div>
          </div>
          {showLesson ? <ChevronUp size={18} className="text-muted-foreground" /> : <ChevronDown size={18} className="text-muted-foreground" />}
        </button>
        <AnimatePresence>
          {showLesson && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="px-4 pb-4 space-y-5">
                {TO_BE_LESSON.sections.map((section, si) => (
                  <div key={si} className="space-y-2">
                    <p className="text-sm font-bold text-primary">{t(section.heading, section.headingEn)}</p>
                    
                    {/* Explanation */}
                    <div className="bg-primary/5 rounded-xl p-3 border border-primary/10">
                      <p className="text-xs text-foreground leading-relaxed">
                        {t(section.explanation, section.explanationEn)}
                      </p>
                    </div>

                    {/* Rule formula */}
                    <div className="bg-accent rounded-xl p-2 text-center">
                      <p className="text-xs font-mono font-bold text-accent-foreground">
                        {t(section.rule, section.ruleEn)}
                      </p>
                    </div>

                    {/* Examples */}
                    <div className="space-y-1.5">
                      {section.rows.map((row, ri) => (
                        <div key={ri} className="bg-secondary/50 rounded-xl p-3">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-xs font-bold text-foreground">{row.pronoun}</span>
                            {row.form && <span className="text-xs font-bold text-primary">{row.form}</span>}
                          </div>
                          <p className="text-xs text-foreground">{row.example}</p>
                          <p className="text-[10px] text-muted-foreground">{row.exampleRu}</p>
                          {(row as any).tip && t((row as any).tip, (row as any).tipEn) && (
                            <p className="text-[10px] text-primary/80 mt-1 italic">💡 {t((row as any).tip, (row as any).tipEn)}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="bg-primary/10 rounded-xl p-3">
                  <p className="text-xs font-bold text-primary mb-1">{t("✨ Сокращения для разговорной речи", "✨ Contractions for spoken English")}</p>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t(
                      "I'm = I am • He's = He is • She's = She is • It's = It is • You're = You are • We're = We are • They're = They are\n\nИспользуйте их в разговорной речи — так звучит естественнее! В формальных текстах лучше писать полную форму.",
                      "I'm = I am • He's = He is • She's = She is • It's = It is • You're = You are • We're = We are • They're = They are\n\nUse these in spoken English — it sounds more natural! In formal writing, use the full form."
                    )}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Word Levels */}
      <div className="space-y-2">
        {levels.map(level => {
          const { learned, total, pct } = getLevelProgress(level);
          const isExpanded = expandedLevel === level;
          const words = wordsByLevel[level] || [];
          const unlockedCount = getUnlockedCount(level);
          const totalBatches = Math.ceil(words.length / BATCH_SIZE);

          return (
            <motion.div key={level} layout className="card-glass overflow-hidden">
              <button onClick={() => setExpandedLevel(isExpanded ? null : level)}
                className="w-full p-3 flex items-center justify-between text-left">
                <div className="flex items-center gap-3 flex-1">
                  <span className="text-[9px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded font-bold">Lv.{level}</span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">{t(levelNames[level].ru, levelNames[level].en)}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[10px] text-muted-foreground">{learned}/{total}</span>
                    </div>
                  </div>
                </div>
                {isExpanded ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="px-3 pb-3 space-y-3">
                      {/* Level Pie Chart */}
                      <div className="flex items-center gap-3 p-2 bg-secondary/30 rounded-xl">
                        <div className="w-16 h-16">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={[
                                  { value: learned },
                                  { value: total - learned },
                                ]}
                                cx="50%" cy="50%"
                                innerRadius={18} outerRadius={28}
                                dataKey="value" strokeWidth={0}
                              >
                                <Cell fill="hsl(var(--primary))" />
                                <Cell fill="hsl(var(--secondary))" />
                              </Pie>
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-foreground">{Math.round(pct)}% {t("изучено", "learned")}</p>
                          <p className="text-[10px] text-muted-foreground">{learned} {t("из", "of")} {total} {t("слов", "words")}</p>
                        </div>
                      </div>
                      {Array.from({ length: totalBatches }, (_, batchIndex) => {
                        const start = batchIndex * BATCH_SIZE;
                        const end = Math.min(start + BATCH_SIZE, words.length);
                        const batchWords = words.slice(start, end);
                        const isUnlocked = start < unlockedCount;
                        const examKey = `${level}-${batchIndex}`;
                        const examPassed = passedExams.includes(examKey);
                        const batchLearned = getBatchLearnedCount(level, batchIndex);
                        const allBatchLearned = batchLearned >= batchWords.length;
                        const showExamButton = isUnlocked && allBatchLearned && !examPassed && batchIndex < totalBatches - 1;

                        return (
                          <div key={batchIndex} className="space-y-1.5">
                            {/* Batch header */}
                            <div className="flex items-center justify-between px-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-muted-foreground">
                                  {t(`Слова ${start + 1}-${end}`, `Words ${start + 1}-${end}`)}
                                </span>
                                {examPassed && <CheckCircle2 size={12} className="text-primary" />}
                              </div>
                              <span className="text-[10px] text-muted-foreground">{batchLearned}/{batchWords.length}</span>
                            </div>

                            {isUnlocked ? (
                              <>
                                {batchWords.map((w) => {
                                  const isLearned = learnedWords.includes(w.en);
                                  const exampleData = WORD_EXAMPLES[w.en];
                                  const toBeExamples = WORD_TO_BE_EXAMPLES[w.en];
                                  const isExampleOpen = expandedExample === w.en;
                                  return (
                                    <div key={w.en} className={`rounded-xl bg-secondary/50 ${isLearned ? "opacity-50" : ""}`}>
                                      <div className="flex items-center justify-between p-2.5">
                                        <div className="flex-1">
                                          <div className="flex items-baseline gap-2">
                                            <span className="text-sm font-bold text-foreground">{w.en}</span>
                                            <span className="text-[10px] text-primary font-mono">{w.transcription}</span>
                                          </div>
                                          <p className="text-xs text-muted-foreground">{w.ru}</p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0 ml-2">
                                          <button
                                            onClick={() => speakWord(w.en)}
                                            className="p-1 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                                            title={t("Прослушать", "Listen")}
                                          >
                                            <Volume2 size={14} />
                                          </button>
                                          {(exampleData || toBeExamples) ? (
                                            <button
                                              onClick={() => setExpandedExample(isExampleOpen ? null : w.en)}
                                              className={`text-[10px] font-medium px-2 py-0.5 rounded-full transition-colors ${isExampleOpen ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary hover:bg-primary/20"}`}
                                            >
                                              {t("Пример", "Example")}
                                            </button>
                                          ) : null}
                                          <button onClick={() => isLearned ? unmarkWordLearned(w.en) : markWordLearned(w.en)}>
                                            {isLearned ? <CheckCircle2 size={20} className="text-primary" /> : <Circle size={20} className="text-muted-foreground" />}
                                          </button>
                                        </div>
                                      </div>
                                      <AnimatePresence>
                                        {isExampleOpen && (exampleData || toBeExamples) && (
                                          <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.2 }}
                                            className="overflow-hidden"
                                          >
                                            <div className="px-2.5 pb-2.5 space-y-2">
                                              {exampleData && (
                                                <div className="bg-primary/5 border border-primary/10 rounded-lg p-2.5">
                                                  <p className="text-xs font-medium text-foreground italic">"{exampleData.en}"</p>
                                                  <p className="text-[10px] text-primary/70 font-mono mt-0.5">[{exampleData.transcription}]</p>
                                                  <p className="text-[11px] text-muted-foreground mt-1">"{exampleData.ru}"</p>
                                                </div>
                                              )}
                                              {toBeExamples ? (
                                                <div className="bg-accent/30 border border-accent/20 rounded-lg p-2.5 space-y-1.5">
                                                  <p className="text-[10px] font-bold text-accent-foreground">{t("Примеры с TO BE", "TO BE Examples")}</p>
                                                  {([
                                                    { label: "🟢 Present", text: toBeExamples.present, ru: toBeExamples.presentRu },
                                                    { label: "🔵 Past", text: toBeExamples.past, ru: toBeExamples.pastRu },
                                                    { label: "🟡 Future", text: toBeExamples.future, ru: toBeExamples.futureRu },
                                                    { label: "❓ Question", text: toBeExamples.question, ru: toBeExamples.questionRu },
                                                    { label: "🔴 Negative", text: toBeExamples.negative, ru: toBeExamples.negativeRu },
                                                  ] as const).map((ex) => (
                                                    <div key={ex.label} className="space-y-0.5">
                                                      <div className="flex items-start gap-2">
                                                        <span className="text-[9px] font-bold text-muted-foreground whitespace-nowrap mt-0.5">{ex.label}</span>
                                                        <div className="flex-1 flex items-center gap-1">
                                                          <p className="text-[11px] text-foreground">{ex.text}</p>
                                                          <button
                                                            onClick={() => speakWord(ex.text)}
                                                            className="p-0.5 rounded-full text-primary/60 hover:text-primary shrink-0"
                                                          >
                                                            <Volume2 size={10} />
                                                          </button>
                                                        </div>
                                                      </div>
                                                      <p className="text-[10px] text-muted-foreground ml-[calc(0.5rem+2ch)] pl-2">{ex.ru}</p>
                                                    </div>
                                                  ))}
                                                </div>
                                              ) : (
                                                !exampleData && (
                                                  <div className="bg-secondary/30 rounded-lg p-2.5 text-center">
                                                    <p className="text-[10px] text-muted-foreground">{t("Примеры скоро появятся", "Examples coming soon")}</p>
                                                  </div>
                                                )
                                              )}
                                            </div>
                                          </motion.div>
                                        )}
                                      </AnimatePresence>
                                    </div>
                                  );
                                })}
                                {showExamButton && (
                                  <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}>
                                    <Button onClick={() => startExam(level, batchIndex)} className="w-full gap-2" size="sm" variant="default">
                                      <GraduationCap size={16} />
                                      {t("Пройти экзамен для разблокировки", "Pass exam to unlock next words")}
                                    </Button>
                                  </motion.div>
                                )}
                              </>
                            ) : (
                              <div className="flex items-center gap-2 p-3 rounded-xl bg-secondary/30 text-muted-foreground">
                                <Lock size={16} />
                                <span className="text-xs">{t("Сдайте экзамен по предыдущим словам", "Pass the exam on previous words")}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default EnglishWords;
