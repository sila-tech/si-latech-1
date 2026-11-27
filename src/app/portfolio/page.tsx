'use client';

import React, { useState } from 'react';
import { collection, query, orderBy } from 'firebase/firestore';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { MobileQuoteBar } from '@/components/mobile-quote-bar';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  Loader2,
  MapPin,
  ImageIcon,
  Film,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from 'lucide-react';
import Link from 'next/link';

interface MediaItem {
  type: 'image' | 'video';
  url: string;
}

interface PortfolioProject {
  id: string;
  title: string;
  description: string;
  location: string;
  status: 'ongoing' | 'completed';
  media: MediaItem[];
  createdAt: any;
}

export default function PortfolioPage() {
  const firestore = useFirestore();
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [filter, setFilter] = useState<'all' | 'completed' | 'ongoing'>('all');

  const portfolioQuery = useMemoFirebase(
    () => query(collection(firestore, 'portfolio'), orderBy('createdAt', 'desc')),
    [firestore]
  );
  const { data: projects, isLoading } = useCollection<PortfolioProject>(portfolioQuery);

  const filteredProjects = projects?.filter((proj) => {
    if (filter === 'all') return true;
    return proj.status === filter;
  });

  const handleOpenLightbox = (project: PortfolioProject) => {
    setSelectedProject(project);
    setActiveMediaIndex(0);
  };

  const handlePrevMedia = () => {
    if (!selectedProject) return;
    setActiveMediaIndex((prev) =>
      prev === 0 ? selectedProject.media.length - 1 : prev - 1
    );
  };

  const handleNextMedia = () => {
    if (!selectedProject) return;
    setActiveMediaIndex((prev) =>
      prev === selectedProject.media.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white text-[#141619]">
      <Header />

      <main className="flex-1 pt-[76px] pb-20">
        {/* Clean Editorial Header */}
        <section className="bg-[#F6F5F2] border-b border-[#E4E2DC] py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-[#6E7480] hover:text-[#141619] transition-colors"
            >
              <ArrowLeft size={14} strokeWidth={1.75} /> Back to Home
            </Link>

            <div className="max-w-3xl space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#095388]">
                Selected Works
              </p>
              <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.025em] text-[#141619] leading-tight">
                Completed &amp; Ongoing Projects
              </h1>
              <p className="text-[15px] text-[#4B5262] leading-relaxed">
                Precast beam-and-block suspended floor slab installations across residential estates, apartments, and commercial developments in Kenya.
              </p>
            </div>
          </div>
        </section>

        {/* Filter & Project Grid */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
          <div className="flex items-center gap-2 mb-10 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all', label: 'All Projects' },
              { id: 'completed', label: 'Completed' },
              { id: 'ongoing', label: 'Ongoing Works' },
            ].map((btn) => (
              <button
                key={btn.id}
                onClick={() => setFilter(btn.id as any)}
                className={`rounded-[4px] px-4 py-2 text-xs font-medium transition-colors border shrink-0 ${
                  filter === btn.id
                    ? 'bg-[#141619] border-[#141619] text-white'
                    : 'bg-white border-[#E4E2DC] text-[#4B5262] hover:text-[#141619]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-28 text-[#6E7480] gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-[#095388]" />
              <p className="text-xs font-medium">Loading projects...</p>
            </div>
          ) : !filteredProjects || filteredProjects.length === 0 ? (
            <div className="text-center py-20 border border-[#E4E2DC] rounded-[4px] bg-[#FAF9F7] max-w-lg mx-auto px-6">
              <ImageIcon className="mx-auto h-10 w-10 text-[#9CA3AF] mb-3" strokeWidth={1.5} />
              <h2 className="text-base font-semibold text-[#141619]">No Projects Listed Yet</h2>
              <p className="text-[#6E7480] text-xs mt-1.5">
                New installations are being documented. Use our calculator or contact us for references near your site.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredProjects.map((proj) => {
                const coverImage = proj.media?.find((m) => m.type === 'image')?.url || '/visuals/hero-architectural-slab.jpg';
                const imageCount = proj.media?.filter((m) => m.type === 'image').length || 0;
                const videoCount = proj.media?.filter((m) => m.type === 'video').length || 0;

                return (
                  <article
                    key={proj.id}
                    onClick={() => handleOpenLightbox(proj)}
                    className="group bg-white rounded-[4px] overflow-hidden border border-[#E4E2DC] flex flex-col cursor-pointer"
                  >
                    <div className="relative aspect-[4/3] bg-[#ECEAE4] overflow-hidden">
                      <img
                        src={coverImage}
                        alt={proj.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        loading="lazy"
                      />

                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                        <span className="w-9 h-9 rounded-full bg-white text-[#141619] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 size={15} />
                        </span>
                      </div>

                      <div className="absolute top-3 left-3">
                        <span className="bg-white/95 text-[#141619] text-[10px] font-medium uppercase tracking-[0.12em] px-2.5 py-1 rounded-[3px]">
                          {proj.status}
                        </span>
                      </div>

                      {(imageCount > 0 || videoCount > 0) && (
                        <div className="absolute bottom-3 right-3">
                          <span className="bg-[#141619]/80 text-white text-[10px] font-medium px-2 py-0.5 rounded-[3px] inline-flex items-center gap-1.5">
                            {imageCount > 0 && (
                              <span className="flex items-center gap-0.5">
                                <ImageIcon size={10} /> {imageCount}
                              </span>
                            )}
                            {videoCount > 0 && (
                              <span className="flex items-center gap-0.5">
                                <Film size={10} /> {videoCount}
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-[#6E7480] inline-flex items-center gap-1">
                          <MapPin size={11} className="text-[#095388]" />
                          {proj.location}
                        </p>
                        <h3 className="font-semibold text-[#141619] text-base leading-snug group-hover:text-[#095388] transition-colors">
                          {proj.title}
                        </h3>
                        <p className="text-[#4B5262] text-xs leading-relaxed line-clamp-3">
                          {proj.description}
                        </p>
                      </div>

                      <div className="border-t border-[#E4E2DC] pt-3.5 flex items-center justify-between text-xs font-medium text-[#095388]">
                        <span>View Gallery</span>
                        <ArrowRight size={14} />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Minimalist CTA Strip */}
        <section className="max-w-7xl mx-auto px-5 sm:px-8 mt-4">
          <div className="bg-[#F6F5F2] border border-[#E4E2DC] rounded-[4px] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="max-w-xl space-y-2">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#141619]">
                Planning your next suspended floor slab?
              </h2>
              <p className="text-[14px] text-[#4B5262]">
                Estimate your beam and block bill of quantities online or request a site measurement from our engineers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/#calculator"
                className="inline-flex items-center justify-center px-5 h-11 rounded-[4px] bg-[#095388] hover:bg-[#073F68] text-white text-xs font-medium transition-colors"
              >
                Open Material Calculator
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center px-5 h-11 rounded-[4px] border border-[#141619] text-[#141619] hover:bg-[#141619] hover:text-white text-xs font-medium transition-colors"
              >
                Contact Engineering Desk
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Lightbox Modal */}
      <Dialog open={selectedProject !== null} onOpenChange={() => setSelectedProject(null)}>
        {selectedProject && (
          <DialogContent className="max-w-3xl bg-[#141619] border border-white/10 p-0 overflow-hidden rounded-[6px] flex flex-col focus:outline-none">
            <div className="relative bg-black flex items-center justify-center min-h-[300px] md:h-[460px]">
              {selectedProject.media && selectedProject.media.length > 0 ? (
                selectedProject.media[activeMediaIndex].type === 'video' ? (
                  <video
                    key={selectedProject.media[activeMediaIndex].url}
                    src={selectedProject.media[activeMediaIndex].url}
                    controls
                    autoPlay
                    muted
                    className="w-full h-full max-h-[460px] object-contain"
                  />
                ) : (
                  <img
                    src={selectedProject.media[activeMediaIndex].url}
                    alt={selectedProject.title}
                    className="w-full h-full max-h-[460px] object-contain"
                  />
                )
              ) : (
                <div className="text-[#9CA3AF] text-xs flex flex-col items-center gap-2">
                  <ImageIcon size={28} />
                  <span>No media loaded.</span>
                </div>
              )}

              {selectedProject.media && selectedProject.media.length > 1 && (
                <>
                  <button
                    onClick={handlePrevMedia}
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/15"
                    title="Previous"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    onClick={handleNextMedia}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center border border-white/15"
                    title="Next"
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className="absolute top-4 right-4 bg-black/70 text-white text-[11px] font-code px-2.5 py-1 rounded-[3px]">
                    {activeMediaIndex + 1} / {selectedProject.media.length}
                  </div>
                </>
              )}
            </div>

            <div className="p-6 bg-[#141619] text-white space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <DialogTitle className="font-headline font-semibold text-lg text-white">
                  {selectedProject.title}
                </DialogTitle>
                <span className="text-xs text-[#9CA3AF] inline-flex items-center gap-1">
                  <MapPin size={12} />
                  {selectedProject.location}
                </span>
              </div>
              <p className="text-xs text-[#D1D5DB] leading-relaxed whitespace-pre-wrap">
                {selectedProject.description}
              </p>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <Footer />
      <MobileQuoteBar />
    </div>
  );
}
