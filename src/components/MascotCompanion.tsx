import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'motion/react';
import { X, Volume2, VolumeX, Send } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

interface ChatAction {
  label: string;
  target: string; // '#section' or '/route'
}

interface ChatMessage {
  id: number;
  sender: 'mascot' | 'user';
  text: string;
  action?: ChatAction;
}

const playSoftChime = (type: 'open' | 'reply' | 'blessing' = 'reply') => {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const notes =
      type === 'blessing'
        ? [
            { f: 523.25, t: 0, d: 0.22 },
            { f: 659.25, t: 0.12, d: 0.24 },
            { f: 783.99, t: 0.24, d: 0.28 },
            { f: 1046.5, t: 0.38, d: 0.5 },
          ]
        : type === 'open'
        ? [
            { f: 587.33, t: 0, d: 0.12 },
            { f: 880, t: 0.08, d: 0.2 },
          ]
        : [{ f: 783.99, t: 0, d: 0.14 }];

    notes.forEach(({ f, t, d }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, ctx.currentTime + t);
      gain.gain.setValueAtTime(0.05, ctx.currentTime + t);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t);
      osc.stop(ctx.currentTime + t + d + 0.05);
    });
  } catch {
    // Ignore audio errors
  }
};

const SPRING_BLESSINGS = [
  'Năm 2027 chúc cưng slay xuyên biên giới, ví dày tiền ting ting, deadline né xa tám thước nha!',
  'Xuân Đinh Mùi 2027 chúc cưng visual đỉnh nóc kịch trần, mood luôn xanh mướt, vibe 10 điểm không có nhưng.',
  'Chúc năm mới làm đâu trúng đó, crush tự đổ, sức khỏe full cây, còn lại để vũ trụ lo!',
  'Cảm ơn cưng đã ghé 3COVANGOC nha. Chúc 2027 phát sáng như đèn lồng đêm thu luôn nè!',
  'Tết 2027 chúc cưng sáng mở mắt có tin vui, trưa ăn ngon hết sảy, tối ngủ thẳng giấc không lo gì hết!',
  'Xin vía 2027 cho cưng: việc nhẹ lương cao, đồng nghiệp đáng yêu, khách hàng duyệt ngay lần đầu!',
  'Chúc gia đình cưng năm Đinh Mùi êm ấm, sum vầy tiếng cười, lúc nào cũng bình an như mâm cơm ngày Tết.',
  'Năm mới bớt nghĩ nhiều, thêm cười nhiều, tiền vào như nước mà chi tiêu vẫn tỉnh táo nha cưng!',
  'Chúc cưng 2027 mở khóa hết ước mơ tồn đọng từ 2026 — hành trình nào cũng mượt mà trọn vẹn!',
  'Kính chúc năm mới an khang thịnh vượng, vạn sự hanh thông, gặp toàn người tử tế và cơ hội xịn!',
  'Vía lành 2027 bay thẳng tới cưng nè: học gì hiểu nhanh, làm gì ra tiền, đi đâu cũng gặp may!',
  'Chúc cưng một năm mới rực rỡ theo đúng chất riêng của mình, không cần chạy đua với ai hết nha!',
  'Xuân sang phúc lộc đầy nhà, tâm an trí sáng, năng lượng lúc nào cũng đầy pin 100%!',
  'Chúc 2027 của cưng như phim hoạt hình 3D xịn: kịch bản cuốn, nhân vật dễ thương và kết thúc viên mãn!',
];

let lastBlessingIdx = -1;
const pickNextBlessing = () => {
  let idx = Math.floor(Math.random() * SPRING_BLESSINGS.length);
  if (SPRING_BLESSINGS.length > 1 && idx === lastBlessingIdx) {
    idx = (idx + 1) % SPRING_BLESSINGS.length;
  }
  lastBlessingIdx = idx;
  return SPRING_BLESSINGS[idx];
};

const QUICK_PROMPTS = [
  'Phim nào slay nhất?',
  'Drama hậu trường',
  'Ai đứng sau team?',
  'Book làm phim 3D',
  'Xin vía Tết 2027',
];

const SECTION_GREETINGS: Record<string, string> = {
  home: 'Ê cưng! Cậu Út 3COVANGOC đây. Nhiều chuyện tí không hay định vô coi phim thiệt vậy?',
  about: 'Góc flex nhẹ của studio tụi tui nè. Nghe xong đừng bất ngờ quá nha cưng!',
  services: 'Rê chuột qua từng dòng là thấy hàng thật liền á. Cưng đang ưng kèo dịch vụ nào?',
  projects: '2 siêu phẩm “Nhà Có Giỗ” với “Rực Sáng Đêm Thu” nằm đây nè. Click là mê, không mê hoàn tiền… à quên xem miễn phí mà!',
  comments: 'Vô đọc bình luận YouTube mà Cậu Út cười tủm tỉm nãy giờ. Khán giả đáng yêu hết phần thiên hạ!',
  team: 'Biệt đội Nhà Ba Cô đó cưng, visual lẫn tay nghề đều nét căng từng pixel.',
  contact: 'Có kèo 3D xịn xò hả? Nhắn lẹ cho team tụi tui chốt đơn liền đi cưng!',
};

function normalize(input: string) {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function getMascotReply(raw: string): { text: string; action?: ChatAction; isBlessing?: boolean } {
  const q = normalize(raw);

  if (/(tet|xuan|chuc|nam moi|2027|li xi|may man|via)/.test(q)) {
    return {
      text: pickNextBlessing(),
      isBlessing: true,
    };
  }
  if (/(nha co gio|dam gio|vang ngoc|tap 1)/.test(q)) {
    return {
      text: '“Nhà Có Giỗ” đỉnh chóp luôn cưng ơi! Kể về Vàng Ngọc tưởng quên ý nghĩa ngày giỗ, ai dè một cú twist nhẹ làm rưng rưng luôn. Hơn 207K view rồi đó, chưa coi là tối cổ nha!',
      action: { label: 'Coi Nhà Có Giỗ liền →', target: '/project/project-1' },
    };
  }
  if (/(ruc sang|dem thu|trung thu)/.test(q)) {
    return {
      text: '“Rực Sáng Đêm Thu” phải gọi là mãn nhãn không tì vết! Hành trình Trung Thu của Vàng Ngọc vừa chill vừa chạm mood gia đình, coi xong muốn gọi về nhà liền.',
      action: { label: 'Coi Rực Sáng Đêm Thu →', target: '/project/project-2' },
    };
  }
  if (/(book|bao gia|gia ca|dat hang|lam phim|hop tac|dich vu|service|motion|branding|edit|storytelling|thue)/.test(q)) {
    return {
      text: 'Kèo nào studio cũng cân đẹp: Hoạt hình 3D, Motion Graphics, Branding Design, Video Editing, Storytelling tới Sản xuất trọn gói. Quăng brief qua mục Liên hệ là team chốt deal mượt như bơ!',
      action: { label: 'Chốt kèo liên hệ →', target: '#contact' },
    };
  }
  if (/(phim|xem gi|du an|trailer|hay|slay|youtube|project)/.test(q)) {
    return {
      text: 'Hỏi đúng người rồi cưng! Hiện studio có 2 con cưng: “Nhà Có Giỗ” và “Rực Sáng Đêm Thu”. Coi cái nào trước cũng slay!',
      action: { label: 'Lướt kho phim →', target: '#projects' },
    };
  }
  if (/(drama|hau truong|nhieu chuyen|tam chuyen|secret|bi mat|ke chuyen)/.test(q)) {
    return {
      text: 'Kéo ghế ngồi lại đây Cậu Út kể nhỏ cho nghe: để ra mấy phút phim đất sét mượt như vậy là team cày render tới lúc mặt Cậu Út ngơ ngác y chang trên avatar luôn á. Đổi lại đọc comment khán giả khen là tỉnh ngủ liền!',
      action: { label: 'Đọc phản hồi khán giả →', target: '#comments' },
    };
  }
  if (/(team|thanh vien|ai lam|ai dung sau|kim tho|tien phat|chi bao|nha ba co|hong linh|dev|website)/.test(q)) {
    return {
      text: 'Spotlight xin chiếu vào Biệt đội Nhà Ba Cô: Lê Kim Thơ (2D Designer & Support 3D), Lê Tiến Phát (3D Modeling & Rendering), Trịnh Chí Bảo (Animation & Post-Production). Còn cái web xịn mịn này là do Lê Hồng Lỉnh code đó nha!',
      action: { label: 'Soi profile team →', target: '#team' },
    };
  }
  if (/(lien he|sdt|so dien thoai|hotline|email|mail|goi|facebook|tiktok|instagram)/.test(q)) {
    return {
      text: 'Lưu số nóng nè cưng: 084 299 2493 (gặp anh Trí Bảo) hoặc mail thẳng về 3covangocstudio@gmail.com. Nhắn lẹ không là lịch kín ráng chịu nha!',
      action: { label: 'Nhắn studio liền →', target: '#contact' },
    };
  }
  if (/(gioi thieu|studio|3covangoc|la gi|la ai)/.test(q)) {
    return {
      text: '3COVANGOC Studio là creative studio gen trẻ ở Việt Nam — mê kể chuyện văn hóa Việt bằng 3D và motion graphics, nói không với nhạt, chỉ có chất và cảm xúc thôi cưng!',
      action: { label: 'Xem thêm về tụi tui →', target: '#about' },
    };
  }
  if (/(ten gi|cau ut|ban la ai|may tuoi|dep trai|cute|de thuong|yeu|thich|ngau|slay)/.test(q)) {
    return {
      text: 'Thôi nha cưng khen nữa là Cậu Út phổng mũi bay khỏi góc màn hình giờ á! Tui là linh vật đất sét chính hiệu của 3COVANGOC, chuyên trực web và nhiều chuyện có tâm!',
    };
  }
  if (/(chao|hello|hi|hey|alo|e |oi|cung)/.test(q)) {
    return {
      text: 'Chào cưng nha! Nay mood sao rồi? Vô coi phim chữa lành hay đang kiếm kèo làm 3D xịn sò nè?',
    };
  }
  if (/(cam on|thank|tks|bye|tam biet|di day)/.test(q)) {
    return {
      text: 'Không có chi nha cưng! Mai mốt nhớ ghé tám tiếp với Cậu Út, đừng có seen không rep tui buồn á!',
    };
  }

  return {
    text: 'Ê câu này khó nhằn nha, Cậu Út tạm đứng hình 2 giây! Nhưng hỏi tui về “Nhà Có Giỗ”, “Rực Sáng Đêm Thu”, drama hậu trường, team Nhà Ba Cô, book kèo 3D hay xin vía Tết 2027 là tui bắn liên thanh liền!',
  };
}

// Minimal ambient dust motes (stays strictly z-10 behind videos and modals)
const DUST_MOTES = [
  { left: '12%', size: 4, duration: 22, delay: 0, color: 'rgba(217, 155, 38, 0.35)' },
  { left: '34%', size: 3, duration: 26, delay: 7, color: 'rgba(232, 186, 120, 0.28)' },
  { left: '58%', size: 4, duration: 24, delay: 4, color: 'rgba(217, 155, 38, 0.3)' },
  { left: '79%', size: 3, duration: 28, delay: 11, color: 'rgba(244, 166, 180, 0.25)' },
  { left: '91%', size: 4, duration: 20, delay: 9, color: 'rgba(217, 155, 38, 0.26)' },
];

export default function MascotCompanion() {
  const location = useLocation();
  const navigate = useNavigate();
  const isHomePage = location.pathname === '/';

  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasGreeted, setHasGreeted] = useState(false);
  const [spamNotice, setSpamNotice] = useState<string | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [isWaving, setIsWaving] = useState(false);
  const [waveFrame, setWaveFrame] = useState<'a' | 'c' | 'b'>('c');
  const [isBlinking, setIsBlinking] = useState(false);
  const [typedTeaser, setTypedTeaser] = useState('');

  const listEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastSendRef = useRef<number>(0);
  const sendTimestampsRef = useRef<number[]>([]);
  const spamTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const waveTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const lastGreetedSectionRef = useRef<string | null>(null);

  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const smoothX = useSpring(mx, { stiffness: 160, damping: 18 });
  const smoothY = useSpring(my, { stiffness: 160, damping: 18 });
  const tiltY = useTransform(smoothX, [0, 1], [-14, 14]);
  const tiltX = useTransform(smoothY, [0, 1], [10, -10]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      mx.set(e.clientX / window.innerWidth);
      my.set(e.clientY / window.innerHeight);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [mx, my]);

  useEffect(() => {
    if (!isHomePage) {
      setActiveSection('projects');
      return;
    }
    const ids = ['home', 'about', 'services', 'projects', 'comments', 'team', 'contact'];
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      { root: null, rootMargin: '-30% 0px -50% 0px', threshold: 0 }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [isHomePage]);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen]);

  useEffect(() => {
    return () => {
      if (spamTimerRef.current) clearTimeout(spamTimerRef.current);
      waveTimersRef.current.forEach((t) => clearTimeout(t));
      waveTimersRef.current = [];
    };
  }, []);

  // Typewriter "composing" loop for teaser bubble
  useEffect(() => {
    if (isOpen || isMinimized) return;
    const fullText = 'Nhiều chuyện tí ko cưng !';
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setTypedTeaser(fullText);
      return;
    }

    let idx = 0;
    let deleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      if (!deleting) {
        idx += 1;
        setTypedTeaser(fullText.slice(0, idx));
        if (idx >= fullText.length) {
          deleting = true;
          timer = setTimeout(tick, 2200);
          return;
        }
        timer = setTimeout(tick, 75);
      } else {
        idx -= 1;
        setTypedTeaser(fullText.slice(0, idx));
        if (idx <= 0) {
          deleting = false;
          timer = setTimeout(tick, 500);
          return;
        }
        timer = setTimeout(tick, 35);
      }
    };

    timer = setTimeout(tick, 350);
    return () => clearTimeout(timer);
  }, [isOpen, isMinimized]);

  // Natural idle/smiling blinking loop for floating Cậu Út
  useEffect(() => {
    if (isMinimized) return;
    let t1: ReturnType<typeof setTimeout>;
    let t2: ReturnType<typeof setTimeout>;

    const scheduleBlink = () => {
      const wait = 2200 + Math.random() * 2200;
      t1 = setTimeout(() => {
        setIsBlinking(true);
        t2 = setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 145);
      }, wait);
    };
    scheduleBlink();

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isMinimized]);

  const triggerWave = () => {
    waveTimersRef.current.forEach((t) => clearTimeout(t));
    waveTimersRef.current = [];
    setIsWaving(true);

    const seq: ('a' | 'c' | 'b')[] = ['c', 'a', 'c', 'b', 'c', 'a', 'c', 'b', 'c'];
    seq.forEach((f, idx) => {
      const t = setTimeout(() => setWaveFrame(f), idx * 170);
      waveTimersRef.current.push(t);
    });
    const endT = setTimeout(() => setIsWaving(false), seq.length * 170 + 120);
    waveTimersRef.current.push(endT);
  };

  // Gentle periodic stop-motion wave while chat remains open
  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const interval = setInterval(() => {
      triggerWave();
    }, 4800);
    return () => clearInterval(interval);
  }, [isOpen, isMinimized]);

  const showSpamWarning = (durationMs = 2400) => {
    setSpamNotice('bình tĩnh cưng ơi để chụy trả lời');
    if (spamTimerRef.current) clearTimeout(spamTimerRef.current);
    spamTimerRef.current = setTimeout(() => {
      setSpamNotice(null);
    }, durationMs);
  };

  const openChat = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        if (soundEnabled) playSoftChime('open');
        triggerWave();
        // Always greet when opening Cậu Út (first open, or switching to a new section)
        if (!hasGreeted) {
          setMessages([
            {
              id: Date.now(),
              sender: 'mascot',
              text: SECTION_GREETINGS[activeSection] || SECTION_GREETINGS.home,
            },
          ]);
          setHasGreeted(true);
          lastGreetedSectionRef.current = activeSection;
        } else if (lastGreetedSectionRef.current !== activeSection) {
          setMessages((curr) => [
            ...curr,
            {
              id: Date.now(),
              sender: 'mascot',
              text: SECTION_GREETINGS[activeSection] || SECTION_GREETINGS.home,
            },
          ]);
          lastGreetedSectionRef.current = activeSection;
        } else {
          setMessages((curr) => [
            ...curr,
            {
              id: Date.now(),
              sender: 'mascot',
              text: 'Quay lại rồi hả cưng! Cậu Út chào lại nè, muốn tám tiếp chuyện gì nào?',
            },
          ]);
        }
        setTimeout(() => inputRef.current?.focus(), 200);
      }
      return next;
    });
  };

  const sendMessage = (textRaw: string) => {
    const trimmed = textRaw.trim();
    if (!trimmed) return;

    const now = Date.now();
    // Anti-spam check: still typing, within 2.5s cooldown, or >= 4 messages within 10s
    sendTimestampsRef.current = sendTimestampsRef.current.filter((ts) => now - ts < 10000);
    if (isTyping || now < cooldownUntil || now - lastSendRef.current < 2200 || sendTimestampsRef.current.length >= 4) {
      if (sendTimestampsRef.current.length >= 4) {
        setCooldownUntil(now + 4000);
        showSpamWarning(4000);
      } else {
        showSpamWarning(2400);
      }
      return;
    }

    lastSendRef.current = now;
    sendTimestampsRef.current.push(now);
    setSpamNotice(null);

    const userMsg: ChatMessage = {
      id: now,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      const reply = getMascotReply(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'mascot',
          text: reply.text,
          action: reply.action,
        },
      ]);
      setIsTyping(false);
      if (soundEnabled) playSoftChime(reply.isBlessing ? 'blessing' : 'reply');
    }, 550);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleAction = (target: string) => {
    if (target.startsWith('#')) {
      const id = target.slice(1);
      if (!isHomePage) {
        navigate('/' + target);
        return;
      }
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      {/* Subtle warm ambient dust (GPU-only, behind videos at z-10) */}
      <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden select-none">
        <style>{`
          @keyframes studio-mote-drift {
            0% { transform: translate3d(0, 108vh, 0); opacity: 0; }
            15% { opacity: 1; }
            85% { opacity: 0.9; }
            100% { transform: translate3d(18px, -10vh, 0); opacity: 0; }
          }
          .studio-mote {
            position: absolute;
            top: 0;
            border-radius: 999px;
            will-change: transform;
            animation: studio-mote-drift linear infinite;
          }
        `}</style>
        {DUST_MOTES.map((m, idx) => (
          <div
            key={idx}
            className="studio-mote"
            style={{
              left: m.left,
              width: `${m.size}px`,
              height: `${m.size}px`,
              background: m.color,
              animationDuration: `${m.duration}s`,
              animationDelay: `-${m.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Bottom-Right Interactive 3D Cậu Út Chat Companion */}
      <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-6 z-[60] flex flex-col items-end gap-2 pointer-events-none">
        <AnimatePresence>
          {isOpen && !isMinimized && (
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto w-[min(90vw,330px)] rounded-2xl studio-card overflow-hidden flex flex-col shadow-[0_28px_70px_-14px_rgba(0,0,0,0.88)]"
            >
              {/* Header */}
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-black/20">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-studio-gold/40 bg-[#1a1d13] shrink-0 relative">
                    <img
                      src={isOpen ? '/images/mascot-cau-ut-smile-wave.jpg' : '/images/mascot-cau-ut.jpg'}
                      alt="Cậu Út"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white leading-tight">Cậu Út</p>
                    <p className="text-[10px] text-studio-gold/90 leading-tight">
                      3COVANGOC Studio
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((s) => !s)}
                    className="text-neutral-400 hover:text-studio-gold transition-colors cursor-pointer p-1"
                    title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
                    aria-label="Bật tắt âm thanh"
                  >
                    {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setIsMinimized(true);
                    }}
                    className="text-[10px] text-neutral-400 hover:text-white transition-colors cursor-pointer px-1"
                    title="Ẩn mascot"
                  >
                    Ẩn
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="text-neutral-400 hover:text-white transition-colors cursor-pointer p-1"
                    aria-label="Đóng trò chuyện"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Message History */}
              <div className="px-3.5 py-3 space-y-2.5 max-h-[250px] overflow-y-auto">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] px-3 py-2 rounded-2xl text-[13px] leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-studio-red text-[#f9f5ee] rounded-br-sm keep-light'
                          : 'bg-white/10 text-white/95 rounded-bl-sm border border-white/10'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.action && (
                      <button
                        type="button"
                        onClick={() => handleAction(msg.action!.target)}
                        className="mt-1.5 text-[11px] font-semibold text-studio-gold hover:text-white transition-colors cursor-pointer"
                      >
                        {msg.action.label}
                      </button>
                    )}
                  </div>
                ))}

                {isTyping && (
                  <div className="flex items-start">
                    <div className="px-3 py-2 rounded-2xl rounded-bl-sm bg-white/10 border border-white/10 text-xs text-neutral-400">
                      Cậu Út đang lên văn...
                    </div>
                  </div>
                )}
                <div ref={listEndRef} />
              </div>

              {/* Anti-spam Notice */}
              <AnimatePresence>
                {spamNotice && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="mx-3.5 mb-2 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-[11px] font-semibold text-studio-gold text-center"
                  >
                    {spamNotice}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Quick Prompts */}
              <div className="px-3.5 pb-2 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="text-[10px] font-medium px-2.5 py-1 rounded-full border border-white/15 bg-white/5 hover:bg-studio-gold/15 hover:border-studio-gold/45 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Input Bar */}
              <form
                onSubmit={handleSubmit}
                className="px-3 py-2.5 border-t border-white/10 flex items-center gap-2 bg-black/20"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Tám với Cậu Út đi cưng..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-full px-3.5 py-1.5 text-xs text-white placeholder:text-neutral-400 focus:outline-none focus:border-studio-gold transition-colors"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Gửi tin nhắn"
                  className="w-8 h-8 rounded-full bg-studio-red hover:bg-[#a61e1e] disabled:opacity-40 text-[#f9f5ee] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <Send size={13} />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Minimized Pill */}
        {isMinimized ? (
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="pointer-events-auto rounded-full studio-card px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-studio-gold hover:text-white transition-colors cursor-pointer"
          >
            Gọi Cậu Út
          </button>
        ) : (
          /* Clickable 3D Cutout Mascot */
          <div style={{ perspective: 900 }} className="pointer-events-auto flex flex-col items-end group relative">
            <AnimatePresence>
              {!isOpen && (
                <motion.span
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="mb-1 mr-1 rounded-full studio-card px-3 py-1 text-[10px] font-semibold text-studio-gold opacity-95 group-hover:opacity-100 transition-opacity pointer-events-none select-none whitespace-nowrap inline-flex items-center min-h-[24px]"
                >
                  <span>{typedTeaser || '\u00A0'}</span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ opacity: [1, 0, 1] }}
                    transition={{ duration: 0.75, repeat: Infinity }}
                    className="ml-0.5 inline-block w-[1.5px] h-3 bg-studio-gold align-middle"
                  />
                </motion.span>
              )}
            </AnimatePresence>

            <motion.button
              type="button"
              onClick={openChat}
              style={{
                rotateX: tiltX,
                rotateY: tiltY,
                transformStyle: 'preserve-3d',
              }}
              animate={
                isWaving
                  ? {
                      y: [0, -8, -2, -8, -2, 0],
                      rotate: [0, -5, 5, -4, 4, 0],
                      scale: [1, 1.06, 1.03, 1.06, 1.02, 1],
                    }
                  : { y: [0, -4, 0], rotate: 0, scale: 1 }
              }
              transition={
                isWaving
                  ? { duration: 1.8, ease: 'easeInOut' }
                  : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
              }
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.95 }}
              aria-label="Nhấn để nói chuyện với Cậu Út"
              title="Nhấn để nói chuyện với Cậu Út"
              className="relative h-28 sm:h-32 aspect-[859/927] cursor-pointer select-none focus:outline-none bg-transparent border-0 p-0 origin-bottom"
            >
              {/* Idle pose (chat closed) */}
              <img
                src="/images/mascot-cau-ut-cutout.png"
                alt="Cậu Út"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_22px_rgba(0,0,0,0.5)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                  !isOpen && !isBlinking ? 'opacity-100' : 'opacity-0'
                }`}
              />
              {/* Blink pose (chat closed) */}
              <img
                src="/images/mascot-cau-ut-blink-cutout.png"
                alt="Cậu Út chớp mắt"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_22px_rgba(0,0,0,0.5)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                  !isOpen && isBlinking ? 'opacity-100' : 'opacity-0'
                }`}
              />

              {/* Real 3D stop-motion clay waving keyframes (chat open) */}
              <img
                src="/images/mascot-wave-a-cutout.png"
                alt="Cậu Út vẫy tay lên"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_22px_rgba(0,0,0,0.5)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                  isOpen && waveFrame === 'a' ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <img
                src="/images/mascot-wave-c-cutout.png"
                alt="Cậu Út mỉm cười chào"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_22px_rgba(0,0,0,0.5)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                  isOpen && waveFrame === 'c' && !isBlinking ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <img
                src="/images/mascot-wave-c-blink-cutout.png"
                alt="Cậu Út mỉm cười chớp mắt"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_22px_rgba(0,0,0,0.5)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                  isOpen && waveFrame === 'c' && isBlinking ? 'opacity-100' : 'opacity-0'
                }`}
              />
              <img
                src="/images/mascot-wave-b-cutout.png"
                alt="Cậu Út vẫy tay ra"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-fill drop-shadow-[0_14px_22px_rgba(0,0,0,0.5)] [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                  isOpen && waveFrame === 'b' ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </motion.button>
          </div>
        )}
      </div>
    </>
  );
}
