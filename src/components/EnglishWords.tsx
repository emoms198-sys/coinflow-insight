import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, ChevronDown, ChevronUp, CheckCircle2, Circle, GraduationCap, Lock, Trophy, X, BarChart3 } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { useFinance } from "@/contexts/FinanceContext";
import { useMemo, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";

interface Word {
  en: string;
  transcription: string;
  ru: string;
  level: number;
}

const WORD_BANK: Word[] = [
  // Level 1 - Basics
  { en: "yes", transcription: "/jɛs/", ru: "да", level: 1 },
  { en: "no", transcription: "/noʊ/", ru: "нет", level: 1 },
  { en: "hello", transcription: "/həˈloʊ/", ru: "привет", level: 1 },
  { en: "goodbye", transcription: "/ɡʊdˈbaɪ/", ru: "до свидания", level: 1 },
  { en: "thank", transcription: "/θæŋk/", ru: "благодарить", level: 1 },
  { en: "please", transcription: "/pliːz/", ru: "пожалуйста", level: 1 },
  { en: "sorry", transcription: "/ˈsɒri/", ru: "извините", level: 1 },
  { en: "good", transcription: "/ɡʊd/", ru: "хороший", level: 1 },
  { en: "bad", transcription: "/bæd/", ru: "плохой", level: 1 },
  { en: "big", transcription: "/bɪɡ/", ru: "большой", level: 1 },
  { en: "small", transcription: "/smɔːl/", ru: "маленький", level: 1 },
  { en: "time", transcription: "/taɪm/", ru: "время", level: 1 },
  { en: "money", transcription: "/ˈmʌni/", ru: "деньги", level: 1 },
  { en: "work", transcription: "/wɜːrk/", ru: "работа", level: 1 },
  { en: "help", transcription: "/hɛlp/", ru: "помощь", level: 1 },
  { en: "need", transcription: "/niːd/", ru: "нужно", level: 1 },
  { en: "want", transcription: "/wɒnt/", ru: "хотеть", level: 1 },
  { en: "have", transcription: "/hæv/", ru: "иметь", level: 1 },
  { en: "make", transcription: "/meɪk/", ru: "делать", level: 1 },
  { en: "go", transcription: "/ɡoʊ/", ru: "идти", level: 1 },
  { en: "come", transcription: "/kʌm/", ru: "приходить", level: 1 },
  { en: "see", transcription: "/siː/", ru: "видеть", level: 1 },
  { en: "know", transcription: "/noʊ/", ru: "знать", level: 1 },
  { en: "think", transcription: "/θɪŋk/", ru: "думать", level: 1 },
  { en: "take", transcription: "/teɪk/", ru: "брать", level: 1 },
  { en: "give", transcription: "/ɡɪv/", ru: "давать", level: 1 },
  { en: "day", transcription: "/deɪ/", ru: "день", level: 1 },
  { en: "night", transcription: "/naɪt/", ru: "ночь", level: 1 },
  { en: "name", transcription: "/neɪm/", ru: "имя", level: 1 },
  { en: "water", transcription: "/ˈwɔːtər/", ru: "вода", level: 1 },
  { en: "food", transcription: "/fuːd/", ru: "еда", level: 1 },
  { en: "home", transcription: "/hoʊm/", ru: "дом", level: 1 },
  { en: "man", transcription: "/mæn/", ru: "мужчина", level: 1 },
  { en: "woman", transcription: "/ˈwʊmən/", ru: "женщина", level: 1 },
  { en: "child", transcription: "/tʃaɪld/", ru: "ребёнок", level: 1 },
  { en: "friend", transcription: "/frɛnd/", ru: "друг", level: 1 },
  { en: "family", transcription: "/ˈfæməli/", ru: "семья", level: 1 },
  { en: "love", transcription: "/lʌv/", ru: "любовь", level: 1 },
  { en: "life", transcription: "/laɪf/", ru: "жизнь", level: 1 },
  { en: "world", transcription: "/wɜːrld/", ru: "мир", level: 1 },
  { en: "year", transcription: "/jɪr/", ru: "год", level: 1 },
  { en: "new", transcription: "/njuː/", ru: "новый", level: 1 },
  { en: "old", transcription: "/oʊld/", ru: "старый", level: 1 },
  { en: "great", transcription: "/ɡreɪt/", ru: "великий", level: 1 },
  { en: "long", transcription: "/lɒŋ/", ru: "длинный", level: 1 },
  { en: "little", transcription: "/ˈlɪtl/", ru: "маленький", level: 1 },
  { en: "own", transcription: "/oʊn/", ru: "собственный", level: 1 },
  { en: "other", transcription: "/ˈʌðər/", ru: "другой", level: 1 },
  { en: "right", transcription: "/raɪt/", ru: "правильный", level: 1 },
  { en: "hand", transcription: "/hænd/", ru: "рука", level: 1 },
  { en: "eye", transcription: "/aɪ/", ru: "глаз", level: 1 },
  { en: "head", transcription: "/hɛd/", ru: "голова", level: 1 },
  { en: "back", transcription: "/bæk/", ru: "назад", level: 1 },
  { en: "way", transcription: "/weɪ/", ru: "путь", level: 1 },
  { en: "place", transcription: "/pleɪs/", ru: "место", level: 1 },
  { en: "car", transcription: "/kɑːr/", ru: "машина", level: 1 },
  { en: "people", transcription: "/ˈpiːpl/", ru: "люди", level: 1 },
  { en: "part", transcription: "/pɑːrt/", ru: "часть", level: 1 },
  { en: "house", transcription: "/haʊs/", ru: "дом", level: 1 },
  { en: "school", transcription: "/skuːl/", ru: "школа", level: 1 },
  { en: "country", transcription: "/ˈkʌntri/", ru: "страна", level: 1 },
  { en: "story", transcription: "/ˈstɔːri/", ru: "история", level: 1 },
  { en: "week", transcription: "/wiːk/", ru: "неделя", level: 1 },
  { en: "mother", transcription: "/ˈmʌðər/", ru: "мать", level: 1 },
  { en: "father", transcription: "/ˈfɑːðər/", ru: "отец", level: 1 },
  { en: "book", transcription: "/bʊk/", ru: "книга", level: 1 },
  { en: "door", transcription: "/dɔːr/", ru: "дверь", level: 1 },
  { en: "morning", transcription: "/ˈmɔːrnɪŋ/", ru: "утро", level: 1 },
  { en: "city", transcription: "/ˈsɪti/", ru: "город", level: 1 },
  { en: "room", transcription: "/ruːm/", ru: "комната", level: 1 },
  { en: "eat", transcription: "/iːt/", ru: "есть", level: 1 },
  { en: "run", transcription: "/rʌn/", ru: "бежать", level: 1 },
  { en: "play", transcription: "/pleɪ/", ru: "играть", level: 1 },
  { en: "read", transcription: "/riːd/", ru: "читать", level: 1 },
  { en: "write", transcription: "/raɪt/", ru: "писать", level: 1 },
  { en: "talk", transcription: "/tɔːk/", ru: "говорить", level: 1 },
  { en: "listen", transcription: "/ˈlɪsn/", ru: "слушать", level: 1 },
  { en: "open", transcription: "/ˈoʊpən/", ru: "открывать", level: 1 },
  { en: "close", transcription: "/kloʊz/", ru: "закрывать", level: 1 },
  { en: "sit", transcription: "/sɪt/", ru: "сидеть", level: 1 },
  { en: "stand", transcription: "/stænd/", ru: "стоять", level: 1 },
  { en: "walk", transcription: "/wɔːk/", ru: "ходить", level: 1 },
  { en: "ask", transcription: "/æsk/", ru: "спрашивать", level: 1 },
  { en: "try", transcription: "/traɪ/", ru: "пытаться", level: 1 },
  { en: "feel", transcription: "/fiːl/", ru: "чувствовать", level: 1 },
  { en: "leave", transcription: "/liːv/", ru: "уходить", level: 1 },
  { en: "call", transcription: "/kɔːl/", ru: "звонить", level: 1 },
  { en: "turn", transcription: "/tɜːrn/", ru: "поворачивать", level: 1 },
  { en: "move", transcription: "/muːv/", ru: "двигаться", level: 1 },
  { en: "live", transcription: "/lɪv/", ru: "жить", level: 1 },
  { en: "begin", transcription: "/bɪˈɡɪn/", ru: "начинать", level: 1 },
  { en: "show", transcription: "/ʃoʊ/", ru: "показывать", level: 1 },
  { en: "hear", transcription: "/hɪr/", ru: "слышать", level: 1 },
  { en: "stop", transcription: "/stɒp/", ru: "остановить", level: 1 },
  { en: "keep", transcription: "/kiːp/", ru: "хранить", level: 1 },
  { en: "start", transcription: "/stɑːrt/", ru: "начать", level: 1 },
  { en: "hold", transcription: "/hoʊld/", ru: "держать", level: 1 },
  { en: "put", transcription: "/pʊt/", ru: "класть", level: 1 },
  { en: "learn", transcription: "/lɜːrn/", ru: "учить", level: 1 },

  // Level 2 - Elementary
  { en: "budget", transcription: "/ˈbʌdʒɪt/", ru: "бюджет", level: 2 },
  { en: "balance", transcription: "/ˈbæləns/", ru: "баланс", level: 2 },
  { en: "income", transcription: "/ˈɪnkʌm/", ru: "доход", level: 2 },
  { en: "expense", transcription: "/ɪkˈspɛns/", ru: "расход", level: 2 },
  { en: "savings", transcription: "/ˈseɪvɪŋz/", ru: "накопления", level: 2 },
  { en: "profit", transcription: "/ˈprɒfɪt/", ru: "прибыль", level: 2 },
  { en: "growth", transcription: "/ɡroʊθ/", ru: "рост", level: 2 },
  { en: "success", transcription: "/səkˈsɛs/", ru: "успех", level: 2 },
  { en: "improve", transcription: "/ɪmˈpruːv/", ru: "улучшать", level: 2 },
  { en: "achieve", transcription: "/əˈtʃiːv/", ru: "достигать", level: 2 },
  { en: "market", transcription: "/ˈmɑːrkɪt/", ru: "рынок", level: 2 },
  { en: "price", transcription: "/praɪs/", ru: "цена", level: 2 },
  { en: "value", transcription: "/ˈvæljuː/", ru: "ценность", level: 2 },
  { en: "trade", transcription: "/treɪd/", ru: "торговля", level: 2 },
  { en: "manage", transcription: "/ˈmænɪdʒ/", ru: "управлять", level: 2 },
  { en: "change", transcription: "/tʃeɪndʒ/", ru: "менять", level: 2 },
  { en: "order", transcription: "/ˈɔːrdər/", ru: "заказ", level: 2 },
  { en: "number", transcription: "/ˈnʌmbər/", ru: "число", level: 2 },
  { en: "group", transcription: "/ɡruːp/", ru: "группа", level: 2 },
  { en: "problem", transcription: "/ˈprɒbləm/", ru: "проблема", level: 2 },
  { en: "fact", transcription: "/fækt/", ru: "факт", level: 2 },
  { en: "result", transcription: "/rɪˈzʌlt/", ru: "результат", level: 2 },
  { en: "question", transcription: "/ˈkwɛstʃən/", ru: "вопрос", level: 2 },
  { en: "answer", transcription: "/ˈænsər/", ru: "ответ", level: 2 },
  { en: "reason", transcription: "/ˈriːzn/", ru: "причина", level: 2 },
  { en: "study", transcription: "/ˈstʌdi/", ru: "изучать", level: 2 },
  { en: "program", transcription: "/ˈproʊɡræm/", ru: "программа", level: 2 },
  { en: "point", transcription: "/pɔɪnt/", ru: "точка", level: 2 },
  { en: "company", transcription: "/ˈkʌmpəni/", ru: "компания", level: 2 },
  { en: "system", transcription: "/ˈsɪstəm/", ru: "система", level: 2 },
  { en: "area", transcription: "/ˈɛriə/", ru: "область", level: 2 },
  { en: "power", transcription: "/ˈpaʊər/", ru: "сила", level: 2 },
  { en: "idea", transcription: "/aɪˈdiːə/", ru: "идея", level: 2 },
  { en: "plan", transcription: "/plæn/", ru: "план", level: 2 },
  { en: "line", transcription: "/laɪn/", ru: "линия", level: 2 },
  { en: "example", transcription: "/ɪɡˈzæmpl/", ru: "пример", level: 2 },
  { en: "thing", transcription: "/θɪŋ/", ru: "вещь", level: 2 },
  { en: "service", transcription: "/ˈsɜːrvɪs/", ru: "сервис", level: 2 },
  { en: "report", transcription: "/rɪˈpɔːrt/", ru: "отчёт", level: 2 },
  { en: "case", transcription: "/keɪs/", ru: "случай", level: 2 },
  { en: "rate", transcription: "/reɪt/", ru: "ставка", level: 2 },
  { en: "cost", transcription: "/kɒst/", ru: "стоимость", level: 2 },
  { en: "office", transcription: "/ˈɒfɪs/", ru: "офис", level: 2 },
  { en: "share", transcription: "/ʃɛr/", ru: "доля", level: 2 },
  { en: "support", transcription: "/səˈpɔːrt/", ru: "поддержка", level: 2 },
  { en: "control", transcription: "/kənˈtroʊl/", ru: "контроль", level: 2 },
  { en: "develop", transcription: "/dɪˈvɛləp/", ru: "развивать", level: 2 },
  { en: "produce", transcription: "/prəˈdjuːs/", ru: "производить", level: 2 },
  { en: "offer", transcription: "/ˈɒfər/", ru: "предлагать", level: 2 },
  { en: "receive", transcription: "/rɪˈsiːv/", ru: "получать", level: 2 },
  { en: "decide", transcription: "/dɪˈsaɪd/", ru: "решать", level: 2 },
  { en: "return", transcription: "/rɪˈtɜːrn/", ru: "возвращать", level: 2 },
  { en: "build", transcription: "/bɪld/", ru: "строить", level: 2 },
  { en: "spend", transcription: "/spɛnd/", ru: "тратить", level: 2 },
  { en: "grow", transcription: "/ɡroʊ/", ru: "расти", level: 2 },
  { en: "allow", transcription: "/əˈlaʊ/", ru: "позволять", level: 2 },
  { en: "add", transcription: "/æd/", ru: "добавлять", level: 2 },
  { en: "meet", transcription: "/miːt/", ru: "встречать", level: 2 },
  { en: "pay", transcription: "/peɪ/", ru: "платить", level: 2 },
  { en: "lead", transcription: "/liːd/", ru: "вести", level: 2 },
  { en: "continue", transcription: "/kənˈtɪnjuː/", ru: "продолжать", level: 2 },
  { en: "set", transcription: "/sɛt/", ru: "устанавливать", level: 2 },
  { en: "interest", transcription: "/ˈɪntrəst/", ru: "интерес", level: 2 },
  { en: "important", transcription: "/ɪmˈpɔːrtənt/", ru: "важный", level: 2 },
  { en: "possible", transcription: "/ˈpɒsəbl/", ru: "возможный", level: 2 },
  { en: "early", transcription: "/ˈɜːrli/", ru: "ранний", level: 2 },
  { en: "young", transcription: "/jʌŋ/", ru: "молодой", level: 2 },
  { en: "general", transcription: "/ˈdʒɛnərəl/", ru: "общий", level: 2 },
  { en: "special", transcription: "/ˈspɛʃəl/", ru: "особый", level: 2 },
  { en: "free", transcription: "/friː/", ru: "свободный", level: 2 },
  { en: "clear", transcription: "/klɪr/", ru: "ясный", level: 2 },
  { en: "sure", transcription: "/ʃʊr/", ru: "уверенный", level: 2 },
  { en: "full", transcription: "/fʊl/", ru: "полный", level: 2 },
  { en: "easy", transcription: "/ˈiːzi/", ru: "лёгкий", level: 2 },
  { en: "hard", transcription: "/hɑːrd/", ru: "трудный", level: 2 },
  { en: "strong", transcription: "/strɒŋ/", ru: "сильный", level: 2 },
  { en: "happy", transcription: "/ˈhæpi/", ru: "счастливый", level: 2 },
  { en: "ready", transcription: "/ˈrɛdi/", ru: "готовый", level: 2 },
  { en: "different", transcription: "/ˈdɪfərənt/", ru: "разный", level: 2 },
  { en: "public", transcription: "/ˈpʌblɪk/", ru: "публичный", level: 2 },
  { en: "simple", transcription: "/ˈsɪmpl/", ru: "простой", level: 2 },
  { en: "whole", transcription: "/hoʊl/", ru: "целый", level: 2 },
  { en: "common", transcription: "/ˈkɒmən/", ru: "общий", level: 2 },
  { en: "real", transcription: "/rɪəl/", ru: "реальный", level: 2 },
  { en: "able", transcription: "/ˈeɪbl/", ru: "способный", level: 2 },
  { en: "available", transcription: "/əˈveɪləbl/", ru: "доступный", level: 2 },
  { en: "certain", transcription: "/ˈsɜːrtn/", ru: "определённый", level: 2 },
  { en: "current", transcription: "/ˈkʌrənt/", ru: "текущий", level: 2 },
  { en: "recent", transcription: "/ˈriːsnt/", ru: "недавний", level: 2 },
  { en: "final", transcription: "/ˈfaɪnl/", ru: "финальный", level: 2 },
  { en: "open", transcription: "/ˈoʊpən/", ru: "открытый", level: 2 },
  { en: "present", transcription: "/ˈprɛznt/", ru: "настоящий", level: 2 },
  { en: "single", transcription: "/ˈsɪŋɡl/", ru: "единственный", level: 2 },
  { en: "personal", transcription: "/ˈpɜːrsənl/", ru: "личный", level: 2 },
  { en: "major", transcription: "/ˈmeɪdʒər/", ru: "основной", level: 2 },
  { en: "social", transcription: "/ˈsoʊʃəl/", ru: "социальный", level: 2 },
  { en: "natural", transcription: "/ˈnætʃərəl/", ru: "натуральный", level: 2 },
  { en: "total", transcription: "/ˈtoʊtl/", ru: "итого", level: 2 },

  // Level 3 - Intermediate
  { en: "capital", transcription: "/ˈkæpɪtl/", ru: "капитал", level: 3 },
  { en: "currency", transcription: "/ˈkʌrənsi/", ru: "валюта", level: 3 },
  { en: "deposit", transcription: "/dɪˈpɒzɪt/", ru: "вклад", level: 3 },
  { en: "invest", transcription: "/ɪnˈvɛst/", ru: "инвестировать", level: 3 },
  { en: "revenue", transcription: "/ˈrɛvənjuː/", ru: "выручка", level: 3 },
  { en: "transfer", transcription: "/ˈtrænsfɜːr/", ru: "перевод", level: 3 },
  { en: "strategy", transcription: "/ˈstrætədʒi/", ru: "стратегия", level: 3 },
  { en: "valuable", transcription: "/ˈvæljʊəbl/", ru: "ценный", level: 3 },
  { en: "patience", transcription: "/ˈpeɪʃəns/", ru: "терпение", level: 3 },
  { en: "knowledge", transcription: "/ˈnɒlɪdʒ/", ru: "знание", level: 3 },
  { en: "account", transcription: "/əˈkaʊnt/", ru: "счёт", level: 3 },
  { en: "payment", transcription: "/ˈpeɪmənt/", ru: "платёж", level: 3 },
  { en: "receipt", transcription: "/rɪˈsiːt/", ru: "квитанция", level: 3 },
  { en: "contract", transcription: "/ˈkɒntrækt/", ru: "контракт", level: 3 },
  { en: "authority", transcription: "/ɔːˈθɒrəti/", ru: "авторитет", level: 3 },
  { en: "evidence", transcription: "/ˈɛvɪdəns/", ru: "доказательство", level: 3 },
  { en: "experience", transcription: "/ɪkˈspɪəriəns/", ru: "опыт", level: 3 },
  { en: "education", transcription: "/ˌɛdʒʊˈkeɪʃn/", ru: "образование", level: 3 },
  { en: "community", transcription: "/kəˈmjuːnəti/", ru: "сообщество", level: 3 },
  { en: "technology", transcription: "/tɛkˈnɒlədʒi/", ru: "технология", level: 3 },
  { en: "situation", transcription: "/ˌsɪtʃuˈeɪʃn/", ru: "ситуация", level: 3 },
  { en: "activity", transcription: "/ækˈtɪvəti/", ru: "деятельность", level: 3 },
  { en: "material", transcription: "/məˈtɪəriəl/", ru: "материал", level: 3 },
  { en: "practice", transcription: "/ˈpræktɪs/", ru: "практика", level: 3 },
  { en: "performance", transcription: "/pəˈfɔːrməns/", ru: "производительность", level: 3 },
  { en: "environment", transcription: "/ɪnˈvaɪrənmənt/", ru: "окружение", level: 3 },
  { en: "opportunity", transcription: "/ˌɒpəˈtjuːnəti/", ru: "возможность", level: 3 },
  { en: "relationship", transcription: "/rɪˈleɪʃnʃɪp/", ru: "отношения", level: 3 },
  { en: "management", transcription: "/ˈmænɪdʒmənt/", ru: "управление", level: 3 },
  { en: "development", transcription: "/dɪˈvɛləpmənt/", ru: "развитие", level: 3 },
  { en: "operation", transcription: "/ˌɒpəˈreɪʃn/", ru: "операция", level: 3 },
  { en: "production", transcription: "/prəˈdʌkʃn/", ru: "производство", level: 3 },
  { en: "agreement", transcription: "/əˈɡriːmənt/", ru: "соглашение", level: 3 },
  { en: "condition", transcription: "/kənˈdɪʃn/", ru: "условие", level: 3 },
  { en: "attention", transcription: "/əˈtɛnʃn/", ru: "внимание", level: 3 },
  { en: "direction", transcription: "/dɪˈrɛkʃn/", ru: "направление", level: 3 },
  { en: "difference", transcription: "/ˈdɪfrəns/", ru: "разница", level: 3 },
  { en: "position", transcription: "/pəˈzɪʃn/", ru: "позиция", level: 3 },
  { en: "standard", transcription: "/ˈstændərd/", ru: "стандарт", level: 3 },
  { en: "resource", transcription: "/rɪˈsɔːrs/", ru: "ресурс", level: 3 },
  { en: "measure", transcription: "/ˈmɛʒər/", ru: "измерять", level: 3 },
  { en: "compare", transcription: "/kəmˈpɛr/", ru: "сравнивать", level: 3 },
  { en: "consider", transcription: "/kənˈsɪdər/", ru: "рассматривать", level: 3 },
  { en: "describe", transcription: "/dɪˈskraɪb/", ru: "описывать", level: 3 },
  { en: "determine", transcription: "/dɪˈtɜːrmɪn/", ru: "определять", level: 3 },
  { en: "establish", transcription: "/ɪˈstæblɪʃ/", ru: "устанавливать", level: 3 },
  { en: "indicate", transcription: "/ˈɪndɪkeɪt/", ru: "указывать", level: 3 },
  { en: "involve", transcription: "/ɪnˈvɒlv/", ru: "вовлекать", level: 3 },
  { en: "maintain", transcription: "/meɪnˈteɪn/", ru: "поддерживать", level: 3 },
  { en: "obtain", transcription: "/əbˈteɪn/", ru: "получать", level: 3 },
  { en: "occur", transcription: "/əˈkɜːr/", ru: "происходить", level: 3 },
  { en: "operate", transcription: "/ˈɒpəreɪt/", ru: "оперировать", level: 3 },
  { en: "perform", transcription: "/pəˈfɔːrm/", ru: "выполнять", level: 3 },
  { en: "prepare", transcription: "/prɪˈpɛr/", ru: "готовить", level: 3 },
  { en: "prevent", transcription: "/prɪˈvɛnt/", ru: "предотвращать", level: 3 },
  { en: "protect", transcription: "/prəˈtɛkt/", ru: "защищать", level: 3 },
  { en: "provide", transcription: "/prəˈvaɪd/", ru: "предоставлять", level: 3 },
  { en: "reduce", transcription: "/rɪˈdjuːs/", ru: "уменьшать", level: 3 },
  { en: "remove", transcription: "/rɪˈmuːv/", ru: "удалять", level: 3 },
  { en: "replace", transcription: "/rɪˈpleɪs/", ru: "заменять", level: 3 },
  { en: "require", transcription: "/rɪˈkwaɪər/", ru: "требовать", level: 3 },
  { en: "respond", transcription: "/rɪˈspɒnd/", ru: "отвечать", level: 3 },
  { en: "select", transcription: "/sɪˈlɛkt/", ru: "выбирать", level: 3 },
  { en: "separate", transcription: "/ˈsɛpəreɪt/", ru: "разделять", level: 3 },
  { en: "suggest", transcription: "/səˈdʒɛst/", ru: "предлагать", level: 3 },
  { en: "identify", transcription: "/aɪˈdɛntɪfaɪ/", ru: "определять", level: 3 },
  { en: "effective", transcription: "/ɪˈfɛktɪv/", ru: "эффективный", level: 3 },
  { en: "financial", transcription: "/faɪˈnænʃəl/", ru: "финансовый", level: 3 },
  { en: "physical", transcription: "/ˈfɪzɪkəl/", ru: "физический", level: 3 },
  { en: "traditional", transcription: "/trəˈdɪʃənl/", ru: "традиционный", level: 3 },
  { en: "cultural", transcription: "/ˈkʌltʃərəl/", ru: "культурный", level: 3 },
  { en: "professional", transcription: "/prəˈfɛʃənl/", ru: "профессиональный", level: 3 },
  { en: "significant", transcription: "/sɪɡˈnɪfɪkənt/", ru: "значительный", level: 3 },
  { en: "similar", transcription: "/ˈsɪmɪlər/", ru: "похожий", level: 3 },
  { en: "various", transcription: "/ˈvɛriəs/", ru: "различный", level: 3 },
  { en: "specific", transcription: "/spəˈsɪfɪk/", ru: "конкретный", level: 3 },
  { en: "necessary", transcription: "/ˈnɛsəsɛri/", ru: "необходимый", level: 3 },
  { en: "potential", transcription: "/pəˈtɛnʃəl/", ru: "потенциальный", level: 3 },
  { en: "additional", transcription: "/əˈdɪʃənl/", ru: "дополнительный", level: 3 },
  { en: "economic", transcription: "/ˌiːkəˈnɒmɪk/", ru: "экономический", level: 3 },
  { en: "commercial", transcription: "/kəˈmɜːrʃəl/", ru: "коммерческий", level: 3 },
  { en: "responsible", transcription: "/rɪˈspɒnsəbl/", ru: "ответственный", level: 3 },
  { en: "appropriate", transcription: "/əˈproʊpriət/", ru: "подходящий", level: 3 },
  { en: "competitive", transcription: "/kəmˈpɛtɪtɪv/", ru: "конкурентный", level: 3 },
  { en: "independent", transcription: "/ˌɪndɪˈpɛndənt/", ru: "независимый", level: 3 },
  { en: "successful", transcription: "/səkˈsɛsfʊl/", ru: "успешный", level: 3 },
  { en: "reasonable", transcription: "/ˈriːznəbl/", ru: "разумный", level: 3 },
  { en: "alternative", transcription: "/ɔːlˈtɜːrnətɪv/", ru: "альтернативный", level: 3 },
  { en: "essential", transcription: "/ɪˈsɛnʃəl/", ru: "существенный", level: 3 },
  { en: "critical", transcription: "/ˈkrɪtɪkl/", ru: "критический", level: 3 },
  { en: "complex", transcription: "/ˈkɒmplɛks/", ru: "сложный", level: 3 },
  { en: "regular", transcription: "/ˈrɛɡjʊlər/", ru: "регулярный", level: 3 },
  { en: "primary", transcription: "/ˈpraɪməri/", ru: "первичный", level: 3 },
  { en: "positive", transcription: "/ˈpɒzətɪv/", ru: "положительный", level: 3 },
  { en: "negative", transcription: "/ˈnɛɡətɪv/", ru: "отрицательный", level: 3 },
  { en: "previous", transcription: "/ˈpriːviəs/", ru: "предыдущий", level: 3 },
  { en: "serious", transcription: "/ˈsɪəriəs/", ru: "серьёзный", level: 3 },
  { en: "political", transcription: "/pəˈlɪtɪkl/", ru: "политический", level: 3 },
  { en: "legal", transcription: "/ˈliːɡl/", ru: "юридический", level: 3 },

  // Level 4 - Upper Intermediate
  { en: "mortgage", transcription: "/ˈmɔːɡɪdʒ/", ru: "ипотека", level: 4 },
  { en: "negotiate", transcription: "/nɪˈɡoʊʃieɪt/", ru: "вести переговоры", level: 4 },
  { en: "leverage", transcription: "/ˈlɛvərɪdʒ/", ru: "рычаг", level: 4 },
  { en: "dividend", transcription: "/ˈdɪvɪdɛnd/", ru: "дивиденд", level: 4 },
  { en: "compound", transcription: "/ˈkɒmpaʊnd/", ru: "сложный процент", level: 4 },
  { en: "diligent", transcription: "/ˈdɪlɪdʒənt/", ru: "усердный", level: 4 },
  { en: "efficient", transcription: "/ɪˈfɪʃənt/", ru: "эффективный", level: 4 },
  { en: "obstacle", transcription: "/ˈɒbstəkl/", ru: "препятствие", level: 4 },
  { en: "venture", transcription: "/ˈvɛntʃər/", ru: "предприятие", level: 4 },
  { en: "ambition", transcription: "/æmˈbɪʃən/", ru: "амбиция", level: 4 },
  { en: "portfolio", transcription: "/pɔːrtˈfoʊlioʊ/", ru: "портфель", level: 4 },
  { en: "guarantee", transcription: "/ˌɡærənˈtiː/", ru: "гарантия", level: 4 },
  { en: "inventory", transcription: "/ˈɪnvəntɔːri/", ru: "инвентарь", level: 4 },
  { en: "liability", transcription: "/ˌlaɪəˈbɪləti/", ru: "обязательство", level: 4 },
  { en: "insurance", transcription: "/ɪnˈʃʊərəns/", ru: "страховка", level: 4 },
  { en: "acknowledge", transcription: "/əkˈnɒlɪdʒ/", ru: "признавать", level: 4 },
  { en: "accumulate", transcription: "/əˈkjuːmjʊleɪt/", ru: "накапливать", level: 4 },
  { en: "accompany", transcription: "/əˈkʌmpəni/", ru: "сопровождать", level: 4 },
  { en: "accomplish", transcription: "/əˈkɒmplɪʃ/", ru: "выполнять", level: 4 },
  { en: "anticipate", transcription: "/ænˈtɪsɪpeɪt/", ru: "предвидеть", level: 4 },
  { en: "appreciate", transcription: "/əˈpriːʃieɪt/", ru: "ценить", level: 4 },
  { en: "circumstance", transcription: "/ˈsɜːrkəmstæns/", ru: "обстоятельство", level: 4 },
  { en: "collaborate", transcription: "/kəˈlæbəreɪt/", ru: "сотрудничать", level: 4 },
  { en: "compensate", transcription: "/ˈkɒmpənseɪt/", ru: "компенсировать", level: 4 },
  { en: "comprehensive", transcription: "/ˌkɒmprɪˈhɛnsɪv/", ru: "всесторонний", level: 4 },
  { en: "concentrate", transcription: "/ˈkɒnsntreɪt/", ru: "концентрировать", level: 4 },
  { en: "consequently", transcription: "/ˈkɒnsɪkwəntli/", ru: "следовательно", level: 4 },
  { en: "contemporary", transcription: "/kənˈtɛmpərəri/", ru: "современный", level: 4 },
  { en: "controversy", transcription: "/ˈkɒntrəvɜːrsi/", ru: "полемика", level: 4 },
  { en: "demonstrate", transcription: "/ˈdɛmənstreɪt/", ru: "демонстрировать", level: 4 },
  { en: "distinguish", transcription: "/dɪˈstɪŋɡwɪʃ/", ru: "различать", level: 4 },
  { en: "eliminate", transcription: "/ɪˈlɪmɪneɪt/", ru: "устранять", level: 4 },
  { en: "emphasize", transcription: "/ˈɛmfəsaɪz/", ru: "подчёркивать", level: 4 },
  { en: "encounter", transcription: "/ɪnˈkaʊntər/", ru: "столкнуться", level: 4 },
  { en: "enormous", transcription: "/ɪˈnɔːrməs/", ru: "огромный", level: 4 },
  { en: "exaggerate", transcription: "/ɪɡˈzædʒəreɪt/", ru: "преувеличивать", level: 4 },
  { en: "fascinating", transcription: "/ˈfæsɪneɪtɪŋ/", ru: "увлекательный", level: 4 },
  { en: "fundamental", transcription: "/ˌfʌndəˈmɛntl/", ru: "фундаментальный", level: 4 },
  { en: "hesitate", transcription: "/ˈhɛzɪteɪt/", ru: "колебаться", level: 4 },
  { en: "hypothesis", transcription: "/haɪˈpɒθəsɪs/", ru: "гипотеза", level: 4 },
  { en: "illustrate", transcription: "/ˈɪləstreɪt/", ru: "иллюстрировать", level: 4 },
  { en: "implication", transcription: "/ˌɪmplɪˈkeɪʃn/", ru: "подтекст", level: 4 },
  { en: "inevitable", transcription: "/ɪnˈɛvɪtəbl/", ru: "неизбежный", level: 4 },
  { en: "initiative", transcription: "/ɪˈnɪʃətɪv/", ru: "инициатива", level: 4 },
  { en: "innovative", transcription: "/ˈɪnəveɪtɪv/", ru: "инновационный", level: 4 },
  { en: "investigate", transcription: "/ɪnˈvɛstɪɡeɪt/", ru: "расследовать", level: 4 },
  { en: "legitimate", transcription: "/lɪˈdʒɪtɪmət/", ru: "законный", level: 4 },
  { en: "manipulate", transcription: "/məˈnɪpjʊleɪt/", ru: "манипулировать", level: 4 },
  { en: "manufacture", transcription: "/ˌmænjʊˈfæktʃər/", ru: "производить", level: 4 },
  { en: "negotiate", transcription: "/nɪˈɡoʊʃieɪt/", ru: "договариваться", level: 4 },
  { en: "obligation", transcription: "/ˌɒblɪˈɡeɪʃn/", ru: "обязательство", level: 4 },
  { en: "participate", transcription: "/pɑːrˈtɪsɪpeɪt/", ru: "участвовать", level: 4 },
  { en: "perspective", transcription: "/pərˈspɛktɪv/", ru: "перспектива", level: 4 },
  { en: "phenomenon", transcription: "/fɪˈnɒmɪnən/", ru: "феномен", level: 4 },
  { en: "predominant", transcription: "/prɪˈdɒmɪnənt/", ru: "преобладающий", level: 4 },
  { en: "preliminary", transcription: "/prɪˈlɪmɪnəri/", ru: "предварительный", level: 4 },
  { en: "privilege", transcription: "/ˈprɪvəlɪdʒ/", ru: "привилегия", level: 4 },
  { en: "prominent", transcription: "/ˈprɒmɪnənt/", ru: "выдающийся", level: 4 },
  { en: "proportion", transcription: "/prəˈpɔːrʃn/", ru: "пропорция", level: 4 },
  { en: "reluctant", transcription: "/rɪˈlʌktənt/", ru: "неохотный", level: 4 },
  { en: "reputation", transcription: "/ˌrɛpjʊˈteɪʃn/", ru: "репутация", level: 4 },
  { en: "resignation", transcription: "/ˌrɛzɪɡˈneɪʃn/", ru: "отставка", level: 4 },
  { en: "significant", transcription: "/sɪɡˈnɪfɪkənt/", ru: "значимый", level: 4 },
  { en: "sophisticated", transcription: "/səˈfɪstɪkeɪtɪd/", ru: "утончённый", level: 4 },
  { en: "substantial", transcription: "/səbˈstænʃəl/", ru: "существенный", level: 4 },
  { en: "supplement", transcription: "/ˈsʌplɪmənt/", ru: "дополнение", level: 4 },
  { en: "surveillance", transcription: "/sɜːrˈveɪləns/", ru: "наблюдение", level: 4 },
  { en: "sympathy", transcription: "/ˈsɪmpəθi/", ru: "сочувствие", level: 4 },
  { en: "tremendous", transcription: "/trɪˈmɛndəs/", ru: "огромный", level: 4 },
  { en: "ultimately", transcription: "/ˈʌltɪmətli/", ru: "в конечном итоге", level: 4 },
  { en: "unprecedented", transcription: "/ʌnˈprɛsɪdɛntɪd/", ru: "беспрецедентный", level: 4 },
  { en: "vulnerable", transcription: "/ˈvʌlnərəbl/", ru: "уязвимый", level: 4 },
  { en: "widespread", transcription: "/ˈwaɪdsprɛd/", ru: "широко распространённый", level: 4 },
  { en: "withdrawal", transcription: "/wɪðˈdrɔːəl/", ru: "снятие", level: 4 },
  { en: "worthwhile", transcription: "/ˌwɜːrθˈwaɪl/", ru: "стоящий", level: 4 },
  { en: "abundance", transcription: "/əˈbʌndəns/", ru: "изобилие", level: 4 },
  { en: "acquisition", transcription: "/ˌækwɪˈzɪʃn/", ru: "приобретение", level: 4 },
  { en: "adequate", transcription: "/ˈædɪkwət/", ru: "адекватный", level: 4 },
  { en: "advocate", transcription: "/ˈædvəkeɪt/", ru: "защитник", level: 4 },
  { en: "aggregate", transcription: "/ˈæɡrɪɡət/", ru: "совокупный", level: 4 },
  { en: "allocate", transcription: "/ˈæləkeɪt/", ru: "распределять", level: 4 },
  { en: "ambiguous", transcription: "/æmˈbɪɡjʊəs/", ru: "двусмысленный", level: 4 },
  { en: "anonymous", transcription: "/əˈnɒnɪməs/", ru: "анонимный", level: 4 },
  { en: "apparatus", transcription: "/ˌæpəˈreɪtəs/", ru: "аппарат", level: 4 },
  { en: "arbitrary", transcription: "/ˈɑːrbɪtrəri/", ru: "произвольный", level: 4 },
  { en: "authentic", transcription: "/ɔːˈθɛntɪk/", ru: "подлинный", level: 4 },
  { en: "bureaucracy", transcription: "/bjʊˈrɒkrəsi/", ru: "бюрократия", level: 4 },
  { en: "commodity", transcription: "/kəˈmɒdəti/", ru: "товар", level: 4 },
  { en: "compatible", transcription: "/kəmˈpætəbl/", ru: "совместимый", level: 4 },

  // Level 5 - Advanced
  { en: "endeavor", transcription: "/ɪnˈdɛvər/", ru: "стремление", level: 5 },
  { en: "flourish", transcription: "/ˈflʌrɪʃ/", ru: "процветать", level: 5 },
  { en: "thrive", transcription: "/θraɪv/", ru: "преуспевать", level: 5 },
  { en: "fortune", transcription: "/ˈfɔːtʃuːn/", ru: "состояние", level: 5 },
  { en: "wealth", transcription: "/wɛlθ/", ru: "богатство", level: 5 },
  { en: "wisdom", transcription: "/ˈwɪzdəm/", ru: "мудрость", level: 5 },
  { en: "deadline", transcription: "/ˈdɛdlaɪn/", ru: "крайний срок", level: 5 },
  { en: "economy", transcription: "/ɪˈkɒnəmi/", ru: "экономика", level: 5 },
  { en: "purpose", transcription: "/ˈpɜːpəs/", ru: "цель", level: 5 },
  { en: "prosperity", transcription: "/prɒˈspɛrɪti/", ru: "процветание", level: 5 },
  { en: "resilience", transcription: "/rɪˈzɪliəns/", ru: "устойчивость", level: 5 },
  { en: "autonomous", transcription: "/ɔːˈtɒnəməs/", ru: "автономный", level: 5 },
  { en: "entrepreneur", transcription: "/ˌɒntrəprəˈnɜːr/", ru: "предприниматель", level: 5 },
  { en: "sustainable", transcription: "/səˈsteɪnəbl/", ru: "устойчивый", level: 5 },
  { en: "ambiguity", transcription: "/ˌæmbɪˈɡjuːəti/", ru: "неоднозначность", level: 5 },
  { en: "benevolent", transcription: "/bɪˈnɛvələnt/", ru: "благожелательный", level: 5 },
  { en: "catastrophe", transcription: "/kəˈtæstrəfi/", ru: "катастрофа", level: 5 },
  { en: "coherent", transcription: "/koʊˈhɪrənt/", ru: "связный", level: 5 },
  { en: "commensurate", transcription: "/kəˈmɛnʃərət/", ru: "соразмерный", level: 5 },
  { en: "compelling", transcription: "/kəmˈpɛlɪŋ/", ru: "убедительный", level: 5 },
  { en: "concession", transcription: "/kənˈsɛʃn/", ru: "уступка", level: 5 },
  { en: "conducive", transcription: "/kənˈdjuːsɪv/", ru: "способствующий", level: 5 },
  { en: "consolidate", transcription: "/kənˈsɒlɪdeɪt/", ru: "укреплять", level: 5 },
  { en: "contemplate", transcription: "/ˈkɒntəmpleɪt/", ru: "созерцать", level: 5 },
  { en: "contingency", transcription: "/kənˈtɪndʒənsi/", ru: "непредвиденное", level: 5 },
  { en: "corroborate", transcription: "/kəˈrɒbəreɪt/", ru: "подтверждать", level: 5 },
  { en: "culminate", transcription: "/ˈkʌlmɪneɪt/", ru: "достигать кульминации", level: 5 },
  { en: "deficiency", transcription: "/dɪˈfɪʃənsi/", ru: "дефицит", level: 5 },
  { en: "deliberate", transcription: "/dɪˈlɪbərət/", ru: "умышленный", level: 5 },
  { en: "deteriorate", transcription: "/dɪˈtɪəriəreɪt/", ru: "ухудшаться", level: 5 },
  { en: "discrepancy", transcription: "/dɪˈskrɛpənsi/", ru: "расхождение", level: 5 },
  { en: "discretion", transcription: "/dɪˈskrɛʃn/", ru: "усмотрение", level: 5 },
  { en: "disposition", transcription: "/ˌdɪspəˈzɪʃn/", ru: "расположение", level: 5 },
  { en: "disseminate", transcription: "/dɪˈsɛmɪneɪt/", ru: "распространять", level: 5 },
  { en: "elaborate", transcription: "/ɪˈlæbərət/", ru: "детальный", level: 5 },
  { en: "elicit", transcription: "/ɪˈlɪsɪt/", ru: "вызывать", level: 5 },
  { en: "eloquent", transcription: "/ˈɛləkwənt/", ru: "красноречивый", level: 5 },
  { en: "encompass", transcription: "/ɪnˈkʌmpəs/", ru: "охватывать", level: 5 },
  { en: "endorse", transcription: "/ɪnˈdɔːrs/", ru: "одобрять", level: 5 },
  { en: "epitome", transcription: "/ɪˈpɪtəmi/", ru: "воплощение", level: 5 },
  { en: "equitable", transcription: "/ˈɛkwɪtəbl/", ru: "справедливый", level: 5 },
  { en: "erroneous", transcription: "/ɪˈroʊniəs/", ru: "ошибочный", level: 5 },
  { en: "exacerbate", transcription: "/ɪɡˈzæsərbeɪt/", ru: "обострять", level: 5 },
  { en: "exemplify", transcription: "/ɪɡˈzɛmplɪfaɪ/", ru: "иллюстрировать", level: 5 },
  { en: "expedite", transcription: "/ˈɛkspɪdaɪt/", ru: "ускорять", level: 5 },
  { en: "feasible", transcription: "/ˈfiːzəbl/", ru: "осуществимый", level: 5 },
  { en: "formidable", transcription: "/ˈfɔːrmɪdəbl/", ru: "грозный", level: 5 },
  { en: "gratitude", transcription: "/ˈɡrætɪtjuːd/", ru: "благодарность", level: 5 },
  { en: "gregarious", transcription: "/ɡrɪˈɡɛriəs/", ru: "общительный", level: 5 },
  { en: "hierarchy", transcription: "/ˈhaɪərɑːrki/", ru: "иерархия", level: 5 },
  { en: "impeccable", transcription: "/ɪmˈpɛkəbl/", ru: "безупречный", level: 5 },
  { en: "imperative", transcription: "/ɪmˈpɛrətɪv/", ru: "императив", level: 5 },
  { en: "inadvertent", transcription: "/ˌɪnədˈvɜːrtənt/", ru: "непреднамеренный", level: 5 },
  { en: "indispensable", transcription: "/ˌɪndɪˈspɛnsəbl/", ru: "незаменимый", level: 5 },
  { en: "infrastructure", transcription: "/ˈɪnfrəstrʌktʃər/", ru: "инфраструктура", level: 5 },
  { en: "inherent", transcription: "/ɪnˈhɪərənt/", ru: "присущий", level: 5 },
  { en: "jurisdiction", transcription: "/ˌdʒʊərɪsˈdɪkʃn/", ru: "юрисдикция", level: 5 },
  { en: "lucrative", transcription: "/ˈluːkrətɪv/", ru: "прибыльный", level: 5 },
  { en: "meticulous", transcription: "/mɪˈtɪkjʊləs/", ru: "скрупулёзный", level: 5 },
  { en: "mitigate", transcription: "/ˈmɪtɪɡeɪt/", ru: "смягчать", level: 5 },
  { en: "nuance", transcription: "/ˈnjuːɑːns/", ru: "нюанс", level: 5 },
  { en: "obsolete", transcription: "/ˈɒbsəliːt/", ru: "устаревший", level: 5 },
  { en: "paradigm", transcription: "/ˈpærədaɪm/", ru: "парадигма", level: 5 },
  { en: "paramount", transcription: "/ˈpærəmaʊnt/", ru: "первостепенный", level: 5 },
  { en: "perpetuate", transcription: "/pərˈpɛtʃueɪt/", ru: "увековечивать", level: 5 },
  { en: "pragmatic", transcription: "/præɡˈmætɪk/", ru: "прагматичный", level: 5 },
  { en: "precarious", transcription: "/prɪˈkɛriəs/", ru: "ненадёжный", level: 5 },
  { en: "precedent", transcription: "/ˈprɛsɪdənt/", ru: "прецедент", level: 5 },
  { en: "profound", transcription: "/prəˈfaʊnd/", ru: "глубокий", level: 5 },
  { en: "proliferate", transcription: "/prəˈlɪfəreɪt/", ru: "размножаться", level: 5 },
  { en: "propensity", transcription: "/prəˈpɛnsəti/", ru: "склонность", level: 5 },
  { en: "reconcile", transcription: "/ˈrɛkənsaɪl/", ru: "примирять", level: 5 },
  { en: "redundant", transcription: "/rɪˈdʌndənt/", ru: "избыточный", level: 5 },
  { en: "repercussion", transcription: "/ˌriːpərˈkʌʃn/", ru: "последствие", level: 5 },
  { en: "scrutinize", transcription: "/ˈskruːtɪnaɪz/", ru: "тщательно изучать", level: 5 },
  { en: "spontaneous", transcription: "/spɒnˈteɪniəs/", ru: "спонтанный", level: 5 },
  { en: "stipulate", transcription: "/ˈstɪpjʊleɪt/", ru: "оговаривать", level: 5 },
  { en: "stringent", transcription: "/ˈstrɪndʒənt/", ru: "строгий", level: 5 },
  { en: "superfluous", transcription: "/suːˈpɜːrfluəs/", ru: "излишний", level: 5 },
  { en: "tangible", transcription: "/ˈtændʒəbl/", ru: "ощутимый", level: 5 },
  { en: "tenacious", transcription: "/tɪˈneɪʃəs/", ru: "упорный", level: 5 },
  { en: "ubiquitous", transcription: "/juːˈbɪkwɪtəs/", ru: "вездесущий", level: 5 },
  { en: "unilateral", transcription: "/ˌjuːnɪˈlætərəl/", ru: "односторонний", level: 5 },
  { en: "versatile", transcription: "/ˈvɜːrsətaɪl/", ru: "универсальный", level: 5 },
  { en: "vindicate", transcription: "/ˈvɪndɪkeɪt/", ru: "оправдывать", level: 5 },
  { en: "volatile", transcription: "/ˈvɒlətaɪl/", ru: "нестабильный", level: 5 },
  { en: "warranted", transcription: "/ˈwɒrəntɪd/", ru: "оправданный", level: 5 },

  // Level 6 - Mastery
  { en: "aberration", transcription: "/ˌæbəˈreɪʃn/", ru: "отклонение", level: 6 },
  { en: "abscond", transcription: "/əbˈskɒnd/", ru: "скрываться", level: 6 },
  { en: "accolade", transcription: "/ˈækəleɪd/", ru: "награда", level: 6 },
  { en: "acrimony", transcription: "/ˈækrɪmoʊni/", ru: "ожесточённость", level: 6 },
  { en: "admonish", transcription: "/ədˈmɒnɪʃ/", ru: "предостерегать", level: 6 },
  { en: "adversity", transcription: "/ədˈvɜːrsəti/", ru: "невзгоды", level: 6 },
  { en: "affinity", transcription: "/əˈfɪnəti/", ru: "близость", level: 6 },
  { en: "alleviate", transcription: "/əˈliːvieɪt/", ru: "облегчать", level: 6 },
  { en: "amalgamate", transcription: "/əˈmælɡəmeɪt/", ru: "объединять", level: 6 },
  { en: "ameliorate", transcription: "/əˈmiːliəreɪt/", ru: "улучшать", level: 6 },
  { en: "anomaly", transcription: "/əˈnɒməli/", ru: "аномалия", level: 6 },
  { en: "antithesis", transcription: "/ænˈtɪθəsɪs/", ru: "антитеза", level: 6 },
  { en: "apprehend", transcription: "/ˌæprɪˈhɛnd/", ru: "задерживать", level: 6 },
  { en: "auspicious", transcription: "/ɔːˈspɪʃəs/", ru: "благоприятный", level: 6 },
  { en: "belligerent", transcription: "/bɪˈlɪdʒərənt/", ru: "враждебный", level: 6 },
  { en: "cacophony", transcription: "/kəˈkɒfəni/", ru: "какофония", level: 6 },
  { en: "capitulate", transcription: "/kəˈpɪtʃʊleɪt/", ru: "капитулировать", level: 6 },
  { en: "clandestine", transcription: "/klænˈdɛstɪn/", ru: "тайный", level: 6 },
  { en: "coalesce", transcription: "/ˌkoʊəˈlɛs/", ru: "сливаться", level: 6 },
  { en: "cognizant", transcription: "/ˈkɒɡnɪzənt/", ru: "осведомлённый", level: 6 },
  { en: "complacent", transcription: "/kəmˈpleɪsnt/", ru: "самодовольный", level: 6 },
  { en: "concomitant", transcription: "/kɒnˈkɒmɪtənt/", ru: "сопутствующий", level: 6 },
  { en: "confiscate", transcription: "/ˈkɒnfɪskeɪt/", ru: "конфисковать", level: 6 },
  { en: "consternation", transcription: "/ˌkɒnstərˈneɪʃn/", ru: "замешательство", level: 6 },
  { en: "contentious", transcription: "/kənˈtɛnʃəs/", ru: "спорный", level: 6 },
  { en: "conundrum", transcription: "/kəˈnʌndrəm/", ru: "головоломка", level: 6 },
  { en: "delineate", transcription: "/dɪˈlɪnieɪt/", ru: "очертить", level: 6 },
  { en: "denigrate", transcription: "/ˈdɛnɪɡreɪt/", ru: "очернять", level: 6 },
  { en: "dichotomy", transcription: "/daɪˈkɒtəmi/", ru: "дихотомия", level: 6 },
  { en: "dilapidated", transcription: "/dɪˈlæpɪdeɪtɪd/", ru: "ветхий", level: 6 },
  { en: "disparate", transcription: "/ˈdɪspərət/", ru: "несоизмеримый", level: 6 },
  { en: "ebullient", transcription: "/ɪˈbʊliənt/", ru: "восторженный", level: 6 },
  { en: "efficacy", transcription: "/ˈɛfɪkəsi/", ru: "действенность", level: 6 },
  { en: "egregious", transcription: "/ɪˈɡriːdʒəs/", ru: "вопиющий", level: 6 },
  { en: "elucidate", transcription: "/ɪˈluːsɪdeɪt/", ru: "разъяснять", level: 6 },
  { en: "emanate", transcription: "/ˈɛməneɪt/", ru: "исходить", level: 6 },
  { en: "enervate", transcription: "/ˈɛnərveɪt/", ru: "ослаблять", level: 6 },
  { en: "enigmatic", transcription: "/ˌɛnɪɡˈmætɪk/", ru: "загадочный", level: 6 },
  { en: "ephemeral", transcription: "/ɪˈfɛmərəl/", ru: "мимолётный", level: 6 },
  { en: "esoteric", transcription: "/ˌɛsəˈtɛrɪk/", ru: "эзотерический", level: 6 },
  { en: "exonerate", transcription: "/ɪɡˈzɒnəreɪt/", ru: "оправдать", level: 6 },
  { en: "extraneous", transcription: "/ɪkˈstreɪniəs/", ru: "посторонний", level: 6 },
  { en: "facetious", transcription: "/fəˈsiːʃəs/", ru: "шутливый", level: 6 },
  { en: "fallacious", transcription: "/fəˈleɪʃəs/", ru: "ошибочный", level: 6 },
  { en: "fastidious", transcription: "/fæˈstɪdiəs/", ru: "привередливый", level: 6 },
  { en: "gratuitous", transcription: "/ɡrəˈtjuːɪtəs/", ru: "безвозмездный", level: 6 },
  { en: "harbinger", transcription: "/ˈhɑːrbɪndʒər/", ru: "предвестник", level: 6 },
  { en: "idiosyncrasy", transcription: "/ˌɪdiəˈsɪŋkrəsi/", ru: "идиосинкразия", level: 6 },
  { en: "ignominious", transcription: "/ˌɪɡnəˈmɪniəs/", ru: "позорный", level: 6 },
  { en: "immutable", transcription: "/ɪˈmjuːtəbl/", ru: "неизменный", level: 6 },
  { en: "impervious", transcription: "/ɪmˈpɜːrviəs/", ru: "невосприимчивый", level: 6 },
  { en: "incorrigible", transcription: "/ɪnˈkɒrɪdʒəbl/", ru: "неисправимый", level: 6 },
  { en: "indelible", transcription: "/ɪnˈdɛlɪbl/", ru: "неизгладимый", level: 6 },
  { en: "ineffable", transcription: "/ɪnˈɛfəbl/", ru: "невыразимый", level: 6 },
  { en: "inscrutable", transcription: "/ɪnˈskruːtəbl/", ru: "непостижимый", level: 6 },
  { en: "intransigent", transcription: "/ɪnˈtrænsɪdʒənt/", ru: "непреклонный", level: 6 },
  { en: "juxtapose", transcription: "/ˈdʒʌkstəpoʊz/", ru: "сопоставлять", level: 6 },
  { en: "magnanimous", transcription: "/mæɡˈnænɪməs/", ru: "великодушный", level: 6 },
  { en: "malfeasance", transcription: "/mælˈfiːzəns/", ru: "правонарушение", level: 6 },
  { en: "nefarious", transcription: "/nɪˈfɛriəs/", ru: "гнусный", level: 6 },
  { en: "obfuscate", transcription: "/ˈɒbfʌskeɪt/", ru: "запутывать", level: 6 },
  { en: "obsequious", transcription: "/əbˈsiːkwiəs/", ru: "подобострастный", level: 6 },
  { en: "onerous", transcription: "/ˈɒnərəs/", ru: "обременительный", level: 6 },
  { en: "opulence", transcription: "/ˈɒpjʊləns/", ru: "роскошь", level: 6 },
  { en: "ostensible", transcription: "/ɒˈstɛnsəbl/", ru: "мнимый", level: 6 },
  { en: "panacea", transcription: "/ˌpænəˈsiːə/", ru: "панацея", level: 6 },
  { en: "perfunctory", transcription: "/pərˈfʌŋktəri/", ru: "формальный", level: 6 },
  { en: "pernicious", transcription: "/pərˈnɪʃəs/", ru: "пагубный", level: 6 },
  { en: "perspicacious", transcription: "/ˌpɜːrspɪˈkeɪʃəs/", ru: "проницательный", level: 6 },
  { en: "pertinacious", transcription: "/ˌpɜːrtɪˈneɪʃəs/", ru: "упорный", level: 6 },
  { en: "plethora", transcription: "/ˈplɛθərə/", ru: "изобилие", level: 6 },
  { en: "prescient", transcription: "/ˈprɛʃnt/", ru: "предвидящий", level: 6 },
  { en: "prevaricate", transcription: "/prɪˈværɪkeɪt/", ru: "уклоняться", level: 6 },
  { en: "propitiate", transcription: "/prəˈpɪʃieɪt/", ru: "умилостивить", level: 6 },
  { en: "quintessential", transcription: "/ˌkwɪntɪˈsɛnʃəl/", ru: "типичный", level: 6 },
  { en: "recalcitrant", transcription: "/rɪˈkælsɪtrənt/", ru: "непокорный", level: 6 },
  { en: "relinquish", transcription: "/rɪˈlɪŋkwɪʃ/", ru: "отказываться", level: 6 },
  { en: "reprehensible", transcription: "/ˌrɛprɪˈhɛnsəbl/", ru: "предосудительный", level: 6 },
  { en: "sagacious", transcription: "/səˈɡeɪʃəs/", ru: "проницательный", level: 6 },
  { en: "sanguine", transcription: "/ˈsæŋɡwɪn/", ru: "оптимистичный", level: 6 },
  { en: "surreptitious", transcription: "/ˌsʌrəpˈtɪʃəs/", ru: "тайный", level: 6 },
  { en: "trepidation", transcription: "/ˌtrɛpɪˈdeɪʃn/", ru: "трепет", level: 6 },
  { en: "untenable", transcription: "/ʌnˈtɛnəbl/", ru: "несостоятельный", level: 6 },
  { en: "vicissitude", transcription: "/vɪˈsɪsɪtjuːd/", ru: "превратность", level: 6 },
  { en: "zealous", transcription: "/ˈzɛləs/", ru: "ревностный", level: 6 },
  { en: "acumen", transcription: "/ˈækjʊmən/", ru: "проницательность", level: 6 },
  { en: "assuage", transcription: "/əˈsweɪdʒ/", ru: "утолять", level: 6 },
  { en: "chicanery", transcription: "/ʃɪˈkeɪnəri/", ru: "крючкотворство", level: 6 },
  { en: "circumspect", transcription: "/ˈsɜːrkəmspɛkt/", ru: "осмотрительный", level: 6 },
  { en: "colloquial", transcription: "/kəˈloʊkwiəl/", ru: "разговорный", level: 6 },
  { en: "duplicity", transcription: "/djuːˈplɪsəti/", ru: "двуличность", level: 6 },
  { en: "excoriate", transcription: "/ɪkˈskɔːrieɪt/", ru: "осуждать", level: 6 },
  { en: "grandiloquent", transcription: "/ɡrænˈdɪləkwənt/", ru: "напыщенный", level: 6 },
  { en: "impetuous", transcription: "/ɪmˈpɛtʃuəs/", ru: "порывистый", level: 6 },
  { en: "inchoate", transcription: "/ɪnˈkoʊeɪt/", ru: "зачаточный", level: 6 },
  { en: "laconic", transcription: "/ləˈkɒnɪk/", ru: "лаконичный", level: 6 },
  { en: "loquacious", transcription: "/loʊˈkweɪʃəs/", ru: "болтливый", level: 6 },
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

function generateExamQuestions(batchWords: Word[], allWords: Word[]): ExamQuestion[] {
  const shuffled = [...batchWords].sort(() => Math.random() - 0.5).slice(0, 5);
  return shuffled.map(word => {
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

const EnglishWords = () => {
  const { t, learnedWords, markWordLearned, unmarkWordLearned, passedExams, markExamPassed } = useFinance();
  const [expandedLevel, setExpandedLevel] = useState<number | null>(null);
  const [showChart, setShowChart] = useState(false);
  const [showLesson, setShowLesson] = useState(false);
  const [examState, setExamState] = useState<{
    level: number;
    batchIndex: number;
    questions: ExamQuestion[];
    currentQ: number;
    score: number;
    answered: number | null;
    finished: boolean;
  } | null>(null);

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
    const questions = generateExamQuestions(batchWords, WORD_BANK);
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
      const passed = examState.score + (examState.answered === examState.questions[examState.currentQ].correctIndex ? 0 : 0) >= 3;
      // score already updated in handleExamAnswer
      if (examState.score >= 3) {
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
    const passed = score >= 3;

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
                <p className="text-muted-foreground">{t(`Правильных ответов: ${score} из ${questions.length}. Нужно минимум 3.`, `Correct answers: ${score} of ${questions.length}. Need at least 3.`)}</p>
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
        <div className="p-2 rounded-xl bg-secondary text-muted-foreground"><BookOpen size={20} /></div>
      </div>

      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(learnedCount / totalCount) * 100}%` }} />
      </div>

      {/* Stats Chart */}
      <motion.div className="card-glass overflow-hidden">
        <button onClick={() => setShowChart(!showChart)}
          className="w-full p-4 flex items-center justify-between text-left">
          <div className="flex items-center gap-2">
            <span className="text-lg">📊</span>
            <div>
              <p className="text-sm font-bold text-foreground">{t("Диаграмма прогресса", "Progress Chart")}</p>
              <p className="text-[10px] text-muted-foreground">{t("Статистика по уровням", "Stats by level")}</p>
            </div>
          </div>
          {showChart ? <ChevronUp size={18} className="text-muted-foreground" /> : <ChevronDown size={18} className="text-muted-foreground" />}
        </button>
        <AnimatePresence>
          {showChart && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="px-4 pb-4 space-y-4">
                {/* Pie Chart */}
                <div className="flex items-center gap-4">
                  <div className="w-28 h-28">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: t("Изучено", "Learned"), value: learnedCount },
                            { name: t("Осталось", "Remaining"), value: totalCount - learnedCount },
                          ]}
                          cx="50%" cy="50%"
                          innerRadius={30} outerRadius={50}
                          dataKey="value" strokeWidth={0}
                        >
                          <Cell fill="hsl(var(--primary))" />
                          <Cell fill="hsl(var(--secondary))" />
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-primary" />
                      <span className="text-xs text-foreground">{t("Изучено", "Learned")}: <b>{learnedCount}</b></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-secondary" />
                      <span className="text-xs text-foreground">{t("Осталось", "Remaining")}: <b>{totalCount - learnedCount}</b></span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{Math.round((learnedCount / totalCount) * 100)}%</p>
                  </div>
                </div>

                {/* Bar Chart by Level */}
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">{t("По уровням", "By Level")}</p>
                  <div className="h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={levels.map(l => {
                        const p = getLevelProgress(l);
                        return { name: `L${l}`, learned: p.learned, total: p.total };
                      })}>
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                        <YAxis hide />
                        <Tooltip
                          contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                          formatter={(value: number, name: string) => [value, name === 'learned' ? t('Изучено', 'Learned') : t('Всего', 'Total')]}
                        />
                        <Bar dataKey="total" fill="hsl(var(--secondary))" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="learned" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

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
                                  return (
                                    <div key={w.en} className={`flex items-center justify-between p-2.5 rounded-xl bg-secondary/50 ${isLearned ? "opacity-50" : ""}`}>
                                      <div className="flex-1">
                                        <div className="flex items-baseline gap-2">
                                          <span className="text-sm font-bold text-foreground">{w.en}</span>
                                          <span className="text-[10px] text-primary font-mono">{w.transcription}</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">{w.ru}</p>
                                      </div>
                                      <button onClick={() => isLearned ? unmarkWordLearned(w.en) : markWordLearned(w.en)} className="shrink-0 ml-2">
                                        {isLearned ? <CheckCircle2 size={20} className="text-primary" /> : <Circle size={20} className="text-muted-foreground" />}
                                      </button>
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
