import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Lock,
  MapPin,
  Moon,
  ScanFace,
  Smartphone,
  Sun,
  Users,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useTheme } from '../context/ThemeContext';
import { api } from '../services/api';

interface BrandingData {
  appName: string;
  organizationName: string;
  contactEmail?: string | null;
  contactPhone?: string | null;
  privacyPolicyText?: string | null;
}

const features = [
  {
    icon: ScanFace,
    title: 'AI Face Recognition',
    desc: 'Verify employee identity through 128-dimensional facial embeddings and live camera capture.',
  },
  {
    icon: Clock,
    title: 'Real-Time Attendance',
    desc: 'Instant check-in and check-out tracking with server-generated IST timestamps.',
  },
  {
    icon: MapPin,
    title: 'GPS Location Verification',
    desc: 'Optional geofencing verifies employee coordinates against assigned office radii.',
  },
  {
    icon: Users,
    title: 'Employee Management',
    desc: 'Manage employee profiles, departments, office assignments, and biometric status.',
  },
  {
    icon: BarChart3,
    title: 'Attendance Analytics',
    desc: 'Interactive daily, weekly, monthly, and department-wise attendance visualizations.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Excel and PDF Reports',
    desc: 'Export filtered attendance summaries cleanly to Excel (.xlsx), CSV, and PDF.',
  },
  {
    icon: Lock,
    title: 'Secure Authentication',
    desc: 'Role-based access control with HTTP-only JWT cookies, CSRF protection, and audit logs.',
  },
  {
    icon: Smartphone,
    title: 'Mobile-Friendly Access',
    desc: 'Responsive interface built for desktop, tablet, Android, and iOS browsers.',
  },
];

const steps = [
  { num: '01', title: 'Register Employee', desc: 'Administrator creates employee profile and credentials.' },
  { num: '02', title: 'Register Employee Face', desc: 'Capture five guided angles for biometric enrollment.' },
  { num: '03', title: 'Open Live Camera', desc: 'Employee opens the live attendance camera on their device.' },
  { num: '04', title: 'Verify Face', desc: 'Live frame is matched against registered facial embeddings.' },
  { num: '05', title: 'Mark Attendance', desc: 'Check-in or check-out is recorded in MySQL with IST time.' },
  { num: '06', title: 'Generate Reports', desc: 'Administrators review analytics and export Excel or PDF reports.' },
];

export function LandingPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [branding, setBranding] = useState<BrandingData>({
    appName: 'Attendance',
    organizationName: 'Attendance',
  });
  const [showPrivacy, setShowPrivacy] = useState(false);

  useEffect(() => {
    api
      .get<{ success: boolean; data: BrandingData }>('/public/branding')
      .then((res) => setBranding(res.data.data))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <a href="#home">
            <Logo />
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-[#059669] transition-colors">
              Home
            </a>
            <a href="#features" className="hover:text-[#059669] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#059669] transition-colors">
              How It Works
            </a>
            <Link to="/employee/login" className="hover:text-[#059669] transition-colors">
              Login
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <Link
              to="/employee/login"
              className="px-3.5 py-2 rounded-xl text-sm font-medium bg-[#059669] text-white hover:bg-[#047857] transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] dark:bg-blue-950/60 border border-emerald-200 dark:border-blue-800 text-[#059669] text-xs font-semibold mb-5">
              <ScanFace className="h-3.5 w-3.5" />
              <span>Attendance Management Platform</span>
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              Smart Attendance. Verified by Face.
            </h1>
            <p className="mt-5 text-lg text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              A secure and intelligent employee attendance management system powered by facial
              recognition.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/employee/login"
                className="px-6 py-3 rounded-xl bg-[#059669] hover:bg-[#047857] text-white font-semibold text-sm shadow-sm transition-colors"
              >
                Start Attendance (Employee Login)
              </Link>
              <Link
                to="/admin/login"
                className="px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-sm transition-colors"
              >
                Admin Login
              </Link>
            </div>
          </motion.div>

          {/* Visual Representation of Face Recognition Attendance */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Live Biometric Verification Preview
                </span>
              </div>
              <span className="text-xs text-slate-400">Asia/Kolkata (IST)</span>
            </div>

            <div className="mt-5 grid sm:grid-cols-2 gap-4 items-center">
              <div className="relative rounded-2xl bg-slate-900 aspect-square flex flex-col items-center justify-center p-6 border border-slate-800">
                <div className="h-32 w-24 rounded-full border-2 border-dashed border-[#059669] flex items-center justify-center">
                  <ScanFace className="h-12 w-12 text-[#059669]" />
                </div>
                <span className="mt-4 text-xs text-slate-300 font-medium">
                  Camera Face Frame
                </span>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5">
                  <div className="flex items-center gap-2 text-[#10B981] font-semibold text-sm">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Check-In Flow</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Live face match verified against registered 5-angle profile.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5">
                  <div className="flex items-center gap-2 text-[#059669] font-semibold text-sm">
                    <MapPin className="h-4 w-4" />
                    <span>Office Geofence</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Optional Haversine GPS distance validation on check-in & check-out.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5">
                  <div className="flex items-center gap-2 text-[#3B82F6] font-semibold text-sm">
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>Audit & Reports</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    Instant MySQL persistence with Excel, CSV, and PDF exports.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-16 bg-white dark:bg-slate-900/50 border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white">Core Capabilities</h2>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              Everything required to manage employee attendance, biometric enrollment, leave, and reporting.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900 p-6 hover:shadow-md transition-shadow"
                >
                  <div className="h-11 w-11 rounded-xl bg-[#ECFDF5] dark:bg-blue-950/60 text-[#059669] flex items-center justify-center mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-slate-900 dark:text-white">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white">How It Works</h2>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Six clear steps from employee onboarding to verified attendance reporting.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {steps.map((s) => (
            <div
              key={s.num}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
            >
              <span className="text-xs font-bold text-[#059669] bg-[#ECFDF5] dark:bg-blue-950/60 px-2.5 py-1 rounded-full">
                Step {s.num}
              </span>
              <h3 className="mt-3 font-semibold text-lg text-slate-900 dark:text-white">
                {s.title}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <Logo />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {branding.organizationName || 'Attendance'} — Employee Attendance Management System
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600 dark:text-slate-400">
            {branding.contactEmail && <span>Contact: {branding.contactEmail}</span>}
            {branding.contactPhone && <span>Phone: {branding.contactPhone}</span>}
            <button
              onClick={() => setShowPrivacy((v) => !v)}
              className="text-[#059669] hover:underline font-medium"
            >
              Privacy Policy
            </button>
          </div>
        </div>
        {showPrivacy && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-600 dark:text-slate-300">
              {branding.privacyPolicyText ||
                'Biometric facial embeddings are processed solely for authorized attendance verification and are not stored as raw images in the application database.'}
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}
