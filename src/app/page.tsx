'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  Campaign,
  Donor,
  calculateTrustScore,
  defaultCampaigns,
  defaultDonors,
} from '@/lib/db';
import {
  ShieldCheck,
  FileCheck2,
  Lock,
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Stethoscope,
  Landmark,
  ReceiptText,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Clinical Document & AI RAG Audit',
    description:
      'Hospital admission sheets, prescriptions, and cost estimates are cross-checked against ICD-10 clinical guidelines before a campaign goes live.',
    icon: FileCheck2,
  },
  {
    step: '02',
    title: 'Multi-Rail Escrow Funding',
    description:
      'Supporters contribute via UPI, card, or on-chain ETH. Every contribution generates an 80G-compliant receipt with an immutable audit trail.',
    icon: Landmark,
  },
  {
    step: '03',
    title: '3-Tranche Hospital Release',
    description:
      'Funds are released directly to the verified hospital in three audited tranches: 30% admission, 40% procedure, and 30% post-op settlement.',
    icon: ShieldCheck,
  },
];

const TRUST_PILLARS = [
  {
    title: 'Verified Patient Records',
    subtitle: 'Hospital-signed intake & ICD-10 coding',
    icon: FileCheck2,
  },
  {
    title: 'Audited Escrow Ledger',
    subtitle: 'Milestone-gated smart contract payouts',
    icon: ReceiptText,
  },
  {
    title: 'AI Risk Scoring',
    subtitle: 'Automated invoice & dosage validation',
    icon: Activity,
  },
  {
    title: 'Direct Hospital Settlement',
    subtitle: 'Zero intermediary fund diversion',
    icon: Lock,
  },
];

export default function MediTrustLanding() {
  const [campaigns, setCampaigns] = useState<Campaign[]>(defaultCampaigns);
  const [donors, setDonors] = useState<Donor[]>(defaultDonors);

  useEffect(() => {
    const unsubCampaigns = onSnapshot(
      collection(db, 'campaigns'),
      (snap) => {
        const list: Campaign[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<Campaign, 'id'>) }));
        if (list.length > 0) setCampaigns(list);
      },
      () => {
        // Fallback to default seed data if offline
      }
    );

    const unsubDonors = onSnapshot(
      collection(db, 'donors'),
      (snap) => {
        const list: Donor[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...(d.data() as Omit<Donor, 'id'>) }));
        if (list.length > 0) setDonors(list);
      },
      () => {
        // Fallback to default seed data if offline
      }
    );

    return () => {
      unsubCampaigns();
      unsubDonors();
    };
  }, []);

  const totalRaised = campaigns.reduce((acc, c) => acc + (c.raisedAmount || 0), 0);
  const totalTarget = campaigns.reduce((acc, c) => acc + (c.targetAmount || 0), 0);
  const totalVerified = campaigns.filter((c) => c.isHospitalVerified).length;
  const verificationRate = campaigns.length > 0 ? Math.round((totalVerified / campaigns.length) * 100) : 0;
  const averageTrust =
    campaigns.length > 0
      ? Math.round(campaigns.reduce((acc, c) => acc + (c.aiTrustScore || calculateTrustScore(c)), 0) / campaigns.length)
      : 0;
  const fundingProgress = totalTarget > 0 ? Math.min(100, Math.round((totalRaised / totalTarget) * 100)) : 0;
  const uniqueDonorsCount = new Set(donors.map((d) => d.name.trim().toLowerCase())).size;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full bg-[#FAF9F6]/90 backdrop-blur-md border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <svg className="w-8 h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="8" fill="#0F766E" />
              <path d="M16 7.5V24.5M7.5 16H24.5" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="16" cy="16" r="3.5" fill="#0F766E" stroke="#A7F3D0" strokeWidth="1.5" />
            </svg>
            <div>
              <span className="text-base font-bold tracking-tight text-[#111827] leading-none block">
                MediTrust
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#6B7280] block mt-0.5">
                Clinical Escrow
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1 bg-[#F3F1EC] p-1 rounded-xl border border-[#E5E7EB]">
            <a
              href="#overview"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#111827] bg-white shadow-2xs border border-[#E5E7EB]/80"
            >
              Overview
            </a>
            <a
              href="#how-it-works"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#6B7280] hover:text-[#111827] transition-colors"
            >
              How It Works
            </a>
            <a
              href="#metrics"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#6B7280] hover:text-[#111827] transition-colors"
            >
              Platform Metrics
            </a>
            <Link
              href="/dashboard"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#6B7280] hover:text-[#111827] transition-colors"
            >
              Campaigns
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="px-4 py-2 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F3F1EC] text-[#111827] text-xs font-semibold transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/dashboard"
              className="px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 shadow-xs"
            >
              <span>Open Console</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="overview" className="bg-grid-clinical border-b border-[#E5E7EB]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Hero Left */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="lg:col-span-7 space-y-6"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>AI-Audited Medical Crowdfunding &amp; Smart Escrow</span>
                </div>

                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-[#111827] leading-[1.1]">
                  Transparent healthcare funding, verified at every clinical milestone.
                </h1>

                <p className="text-base text-[#4B5563] leading-relaxed max-w-2xl">
                  MediTrust connects patients, partner hospitals, and donors through clinical
                  document verification and 3-tranche escrow release—ensuring every contribution
                  reaches verified care.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/dashboard"
                    className="px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#0D625B] text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 shadow-sm"
                  >
                    <span>Explore Active Cases</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="px-6 py-3 rounded-xl bg-white hover:bg-[#F3F1EC] text-[#111827] border border-[#E5E7EB] text-sm font-semibold transition-colors"
                  >
                    Hospital &amp; Patient Sign In
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[#E5E7EB] max-w-lg">
                  <div>
                    <div className="text-2xl font-bold text-[#111827] tabular-nums">{averageTrust}%</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">Avg. AI Trust Index</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#111827] tabular-nums">3-Stage</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">Milestone Escrow</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-[#111827] tabular-nums">80G</div>
                    <div className="text-xs text-[#6B7280] mt-0.5">Verified Tax Receipts</div>
                  </div>
                </div>
              </motion.div>

              {/* Hero Right: Clinical Verification Card */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.1 }}
                className="lg:col-span-5"
              >
                <div className="surface-card rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center text-[#0F766E]">
                        <Stethoscope className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#111827]">
                          Clinical Escrow Overview
                        </div>
                        <div className="text-[11px] font-mono text-[#6B7280]">
                          ICD-10 &amp; On-Chain Verification
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-[11px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      Live Registry
                    </span>
                  </div>

                  <div className="relative h-56 w-full rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] flex items-center justify-center overflow-hidden">
                    <Image
                      src="/hologram.png"
                      alt="MediTrust Clinical Diagnostics Visual"
                      fill
                      className="object-contain p-4"
                      priority
                    />
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#6B7280] flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-[#0F766E]" />
                        Hospital Verified Cases
                      </span>
                      <span className="font-semibold text-[#111827] tabular-nums">
                        {totalVerified} / {campaigns.length}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#6B7280] flex items-center gap-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-[#0F766E]" />
                        RAG Medical Claims Audit
                      </span>
                      <span className="font-semibold text-[#059669] tabular-nums">{averageTrust} / 100 Trust</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#6B7280] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[#0F766E]" />
                        Disbursement Model
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-[#111827]">
                        30% · 40% · 30%
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-2xl mb-10">
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#0F766E] font-semibold">
              Escrow Architecture
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111827] mt-1">
              Built for clinical accountability from intake to discharge
            </h2>
            <p className="text-sm text-[#6B7280] mt-2 leading-relaxed">
              Every campaign follows a standardized medical audit and milestone disbursement
              lifecycle before funds leave escrow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="surface-card surface-card-hover rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] flex items-center justify-center text-[#0F766E]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-semibold text-[#6B7280]">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#111827]">{item.title}</h3>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Platform Metrics & Trust Pillars */}
        <section id="metrics" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Left 2 Columns: Live Metrics */}
            <div className="lg:col-span-2 space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">Live Platform Metrics</h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Real-time funding progress and hospital verification coverage from the active registry.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="surface-card rounded-2xl p-6 flex flex-col justify-between min-h-[190px]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#6B7280]">Total Funds Escrowed</span>
                    <span className="text-[11px] font-semibold text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] px-2 py-0.5 rounded-full tabular-nums">
                      {fundingProgress}% of goal
                    </span>
                  </div>
                  <div className="text-3xl font-bold text-[#111827] tabular-nums my-2">
                    ₹{totalRaised.toLocaleString()}
                  </div>
                  <div className="w-full bg-[#F3F1EC] h-2 rounded-full overflow-hidden my-3">
                    <div
                      className="bg-[#0F766E] h-full rounded-full transition-all duration-500"
                      style={{ width: `${fundingProgress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#6B7280] pt-1">
                    <span className="tabular-nums">{uniqueDonorsCount} Active Donors</span>
                    <span className="tabular-nums">Target: ₹{totalTarget.toLocaleString()}</span>
                  </div>
                </div>

                <div className="surface-card rounded-2xl p-6 flex flex-col justify-between min-h-[190px]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#6B7280]">Hospital Verification Rate</span>
                    <span className="text-[11px] font-semibold text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full">
                      Audited
                    </span>
                  </div>
                  <div className="text-3xl font-bold text-[#111827] tabular-nums my-2">
                    {verificationRate}%
                  </div>
                  <div className="w-full bg-[#F3F1EC] h-2 rounded-full overflow-hidden my-3">
                    <div
                      className="bg-[#059669] h-full rounded-full transition-all duration-500"
                      style={{ width: `${verificationRate}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#6B7280] pt-1">
                    <span className="tabular-nums">{totalVerified} Verified Appeals</span>
                    <span className="tabular-nums">{campaigns.length} Active Cases</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Trust Pillars */}
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-[#111827]">Trust &amp; Compliance</h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Standardized safeguards enforced on every medical campaign.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
                {TRUST_PILLARS.map((pillar) => {
                  const Icon = pillar.icon;
                  return (
                    <div
                      key={pillar.title}
                      className="surface-card rounded-xl p-4 flex items-center gap-3.5"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#F3F1EC] border border-[#E5E7EB] flex items-center justify-center text-[#0F766E] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#111827]">{pillar.title}</div>
                        <div className="text-xs text-[#6B7280]">{pillar.subtitle}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
          <p>&copy; {new Date().getFullYear()} MediTrust. Verified Clinical Crowdfunding &amp; Escrow.</p>
          <div className="flex items-center gap-5">
            <Link href="/dashboard" className="hover:text-[#111827] transition-colors">
              Clinical Console
            </Link>
            <Link href="/login" className="hover:text-[#111827] transition-colors">
              Portal Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
