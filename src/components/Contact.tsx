import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { saveContactInquiry } from '../services/db';
import ConfirmModal from './ConfirmModal';

export default function Contact() {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [service, setService] = useState('3D Animation');
  const [message, setMessage] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  const isDirty = Boolean(name.trim() || email.trim() || message.trim());

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const handleResetForm = () => {
    setName('');
    setEmail('');
    setService('3D Animation');
    setMessage('');
    setShowExitConfirm(false);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanEmail || !cleanMessage) return;

    setIsSubmitting(true);
    try {
      await saveContactInquiry({ name: cleanName, email: cleanEmail, service, message: cleanMessage });
      setIsSubmitted(true);
      handleResetForm();
      setTimeout(() => setIsSubmitted(false), 6000);
    } catch (err) {
      console.error('Lỗi khi gửi liên hệ:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTitle = () => {
    const title = t.contact.title;
    if (title.includes('BẮT ĐẦU')) {
      const parts = title.split('BẮT ĐẦU');
      return (
        <>
          {parts[0]}
          <br />
          <span className="font-serif italic font-semibold text-studio-red">
            BẮT ĐẦU
          </span>
          <br />
          {parts[1]}
        </>
      );
    }
    if (title.includes('BEGINS')) {
      const parts = title.split('BEGINS');
      return (
        <>
          {parts[0]}
          <br />
          <span className="font-serif italic font-semibold text-studio-red">
            BEGINS
          </span>
          <br />
          {parts[1]}
        </>
      );
    }
    return title;
  };

  return (
    <section
      id="contact"
      className="py-24 sm:py-32 relative overflow-hidden border-t border-white/5"
    >
      <div className="container mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-20 items-start">
          {/* Left: Clean Call-Sheet Contact Info (no boxed icon badges) */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true, margin: '-80px' }}
            className="lg:col-span-6"
          >
            <h2 className="editorial-tag mb-7">
              <span /> {t.contact.tag}
            </h2>

            <h3 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.02] tracking-[-0.03em] text-white mb-7">
              {renderTitle()}
            </h3>

            <p className="text-neutral-400 text-sm sm:text-base mb-12 max-w-md leading-relaxed">
              {t.contact.desc}
            </p>

            <div className="space-y-7 max-w-md border-t border-white/10 pt-8">
              <a href="tel:0842992493" className="block group">
                <p className="text-[10px] uppercase tracking-[0.26em] text-neutral-400 mb-1">
                  {t.contact.phone}
                </p>
                <p className="text-xl sm:text-2xl font-bold text-white group-hover:text-studio-gold transition-colors">
                  084 299 2493 <span className="text-sm font-normal text-neutral-400">(Trí Bảo)</span>
                </p>
              </a>

              <a href="mailto:3covangocstudio@gmail.com" className="block group">
                <p className="text-[10px] uppercase tracking-[0.26em] text-neutral-400 mb-1">
                  {t.contact.email}
                </p>
                <p className="text-lg sm:text-2xl font-bold text-white group-hover:text-studio-gold transition-colors break-all">
                  3covangocstudio@gmail.com
                </p>
              </a>

              <div className="pt-2 flex flex-wrap items-center gap-6 text-xs font-semibold uppercase tracking-[0.22em] text-neutral-400">
                <a
                  href="https://www.facebook.com/3covangocstudio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-sweep hover:text-studio-gold"
                >
                  Facebook →
                </a>
                <a
                  href="https://www.youtube.com/@3covangocstudio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-sweep hover:text-studio-gold"
                >
                  YouTube →
                </a>
                <a
                  href="https://www.tiktok.com/@3covangocstudio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-sweep hover:text-studio-gold"
                >
                  TikTok →
                </a>
              </div>
            </div>
          </motion.div>

          {/* Right: Editorial Underline Form */}
          <motion.div
            id="contact-form"
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.85, delay: 0.1 }}
            viewport={{ once: true, margin: '-80px' }}
            className="lg:col-span-6 studio-card p-8 sm:p-11 rounded-2xl relative"
          >
            {isSubmitted && (
              <div className="mb-6 pb-4 border-b border-emerald-500/40 text-emerald-400 text-sm">
                Cảm ơn bạn! Thông tin đã được lưu và studio sẽ sớm phản hồi.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-7">
              <div>
                <label className="block text-[10px] uppercase font-semibold tracking-[0.24em] text-neutral-400 mb-1">
                  {t.contact.form.name}
                </label>
                <input
                  type="text"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder={t.contact.form.placeholderName}
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold tracking-[0.24em] text-neutral-400 mb-1">
                  {t.contact.form.email}
                </label>
                <input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder={t.contact.form.placeholderEmail}
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold tracking-[0.24em] text-neutral-400 mb-1">
                  {t.contact.form.service}
                </label>
                <select
                  name="service"
                  value={service}
                  onChange={(e) => setService(e.target.value)}
                  className="studio-input bg-transparent cursor-pointer"
                >
                  <option value="3D Animation" className="bg-[#14110f] text-white">
                    {t.contact.form.options.animation}
                  </option>
                  <option value="Motion Graphics" className="bg-[#14110f] text-white">
                    {t.contact.form.options.motion}
                  </option>
                  <option value="Branding Design" className="bg-[#14110f] text-white">
                    {t.contact.form.options.branding}
                  </option>
                  <option value="Khác" className="bg-[#14110f] text-white">
                    {t.contact.form.options.other}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-semibold tracking-[0.24em] text-neutral-400 mb-1">
                  {t.contact.form.message}
                </label>
                <textarea
                  name="message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                  rows={3}
                  placeholder={t.contact.form.placeholderMessage}
                  className="studio-input resize-none"
                />
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center gap-4">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:flex-1 py-4 bg-studio-red hover:bg-[#a61e1e] disabled:opacity-50 text-[#f9f5ee] text-xs font-semibold uppercase tracking-[0.22em] rounded-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Đang gửi...</span>
                    </>
                  ) : (
                    t.contact.form.submit
                  )}
                </button>

                {isDirty && (
                  <button
                    type="button"
                    onClick={() => setShowExitConfirm(true)}
                    className="w-full sm:w-auto px-5 py-4 text-xs uppercase tracking-[0.2em] text-neutral-400 hover:text-white border border-white/15 rounded-sm transition-colors cursor-pointer"
                  >
                    Xóa nháp
                  </button>
                )}
              </div>
            </form>

            <ConfirmModal
              isOpen={showExitConfirm}
              title="Bạn có muốn thoát không?"
              message="Nội dung bạn đang soạn thảo trong biểu mẫu liên hệ chưa được gửi đi. Bạn có chắc muốn thoát và xóa dữ liệu này?"
              confirmText="Xác nhận thoát & xóa"
              cancelText="Ở lại tiếp tục"
              onConfirm={handleResetForm}
              onCancel={() => setShowExitConfirm(false)}
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
