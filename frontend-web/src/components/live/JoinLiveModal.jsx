import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Radio, ArrowRight } from 'lucide-react';

export default function JoinLiveModal({ open, onClose }) {
  const navigate = useNavigate();
  const [pinCode, setPinCode] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanPin = pinCode.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (!cleanPin || cleanPin.length < 4) {
      setError('Vui lòng nhập mã phòng hợp lệ (tối thiểu 4-6 ký tự)');
      return;
    }
    setError('');
    onClose();
    navigate(`/live?pin=${encodeURIComponent(cleanPin)}`);
  };

  const handleInputChange = (e) => {
    const val = e.target.value.toUpperCase();
    setPinCode(val);
    if (error) setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-[#1A1D28] rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#EDEFF4] dark:border-[#2E3856]">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Icon & Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#4255FF] to-[#2E3ED6] flex items-center justify-center text-white shadow-lg shadow-[#4255FF]/25 mb-4">
            <Radio className="w-8 h-8 animate-pulse" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#282E3E] dark:text-white">
            Tham gia phòng Live
          </h2>
          <p className="text-sm font-medium text-[#586380] dark:text-[#A8B1D1] mt-1.5">
            Nhập mã PIN hiển thị trên màn hình của người tạo phòng để bắt đầu thi đấu trực tiếp.
          </p>
        </div>

        {/* Form input PIN */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="text"
              autoFocus
              maxLength={10}
              placeholder="Ví dụ: NAJ-P4D hoặc 123456"
              value={pinCode}
              onChange={handleInputChange}
              className={`w-full text-center text-2xl font-mono font-bold tracking-widest px-4 py-3.5 rounded-2xl border-2 transition-all bg-[#F6F7FB] dark:bg-[#0A082D] text-[#282E3E] dark:text-white placeholder:text-gray-400 placeholder:text-base placeholder:tracking-normal focus:outline-none ${
                error
                  ? 'border-red-500 focus:border-red-500 ring-4 ring-red-500/10'
                  : 'border-[#D9DDE8] dark:border-[#2E3856] focus:border-[#4255FF] ring-4 ring-[#4255FF]/10'
              }`}
            />
            {error && (
              <p className="text-xs font-semibold text-red-500 mt-2 text-center animate-in fade-in">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 px-6 rounded-2xl bg-[#4255FF] hover:bg-[#3245E5] text-white font-bold text-base shadow-lg shadow-[#4255FF]/30 flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
          >
            <span>Vào phòng chơi</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-[#586380] dark:text-[#A8B1D1]">
          Bạn cũng có thể truy cập trực tiếp đường dẫn <span className="font-bold text-[#4255FF]">/live</span>
        </div>
      </div>
    </div>
  );
}
