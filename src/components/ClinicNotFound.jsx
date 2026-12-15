import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';

function ClinicNotFound({ slug }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
      <motion.div className="text-center max-w-md" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <motion.div className="inline-flex items-center justify-center w-24 h-24 rounded-2xl bg-gradient-to-br from-red-400 to-red-600 mb-6" animate={{ scale: [1, 1.05, 1] }} transition={{ duration: 2, repeat: Infinity }}>
          <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </motion.div>

        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-3">العيادة غير موجودة</h1>
        <p className="text-gray-600 dark:text-gray-400 mb-6 leading-relaxed">
          لم نتمكن من العثور على صفحة العيادة المطلوبة{slug ? <span className="font-semibold"> ({slug})</span> : ''}. تأكد من صحة الرابط أو تواصل مع العيادة مباشرة.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link to="/" className="btn-primary justify-center">العودة للصفحة الرئيسية</Link>
          <button type="button" onClick={() => window.history.back()} className="btn-secondary justify-center">رجوع</button>
        </div>
      </motion.div>
    </div>
  );
}

export default ClinicNotFound;
