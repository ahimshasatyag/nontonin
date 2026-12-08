import { Reveal, RevealItem } from '@/components/motion/Reveal'
import {
  formatRupiah,
  getStudioSeats,
  LOCAL_STUDIOS,
} from '@/features/booking/data/localSeed'
import type { StudioType } from '@/types/cinema'

interface HomeStudioClassSectionProps {
  onFilterByStudio: (studioType: StudioType) => void
  onGoStudios: () => void
}

const STUDIO_NOTES: Record<StudioType, string> = {
  IMAX: 'Layar ekstra lebar 16m dengan sudut pandang imersif untuk film aksi dan fiksi ilmiah.',
  DOLBY: 'Ruang akustik Dolby Atmos dengan layar 14m dan kemiringan kursi bertingkat.',
  PREMIERE: 'Kapasitas terbatas 48 kursi berjarak lapang dengan kenyamanan baris belakang.',
  REGULAR: 'Auditorium standar 96 kursi yang seimbang untuk tontonan harian berbagai genre.',
}

export function HomeStudioClassSection({
  onFilterByStudio,
  onGoStudios,
}: HomeStudioClassSectionProps) {
  return (
    <section
      aria-labelledby="heading-kelas-studio"
      className="mx-auto max-w-[1380px] border-t border-[#332b1c] px-5 py-14 md:px-10 md:py-20"
    >
      <Reveal className="flex flex-col justify-between gap-4 pb-8 md:flex-row md:items-end">
        <div>
          <h2
            id="heading-kelas-studio"
            className="font-display text-4xl font-extrabold uppercase leading-none tracking-[-0.02em] text-[#f4efe4] md:text-5xl"
          >
            Perbandingan Kelas Studio
          </h2>
          <p className="mt-2.5 max-w-[62ch] text-sm text-[#c2b8a3]">
            Setiap tipe studio memakai dimensi layar dan jarak baris kursi yang
            berbeda saat dihitung pada pratinjau sudut pandang 3D.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoStudios}
          className="inline-flex min-h-11 shrink-0 items-center border border-[#4a3c22] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.08em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:text-[#ffd55a]"
        >
          Buka Halaman Studio
        </button>
      </Reveal>

      <div className="grid grid-cols-1 gap-px border border-[#332b1c] bg-[#332b1c] sm:grid-cols-2 lg:grid-cols-4">
        {LOCAL_STUDIOS.map((studio, idx) => {
          const seatCount = getStudioSeats(studio.id).length
          return (
            <RevealItem
              key={studio.id}
              index={idx}
              className="flex h-full flex-col justify-between bg-[#1b1812] p-5 md:p-6"
            >
              <div>
                <div className="flex items-baseline justify-between gap-2 border-b border-[#2d2518] pb-3">
                  <h3 className="font-display text-3xl font-extrabold uppercase leading-none text-[#f4efe4]">
                    {studio.studioType}
                  </h3>
                  <span className="tabular text-xs font-bold text-[#ffc24a]">
                    {formatRupiah(studio.basePrice)}
                  </span>
                </div>

                <dl className="tabular mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#c2b8a3]">Ukuran Layar</dt>
                    <dd className="font-semibold text-[#f4efe4]">
                      {studio.screenWidth}m × {studio.screenHeight}m
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#c2b8a3]">Kapasitas</dt>
                    <dd className="font-semibold text-[#f4efe4]">
                      {seatCount} kursi ({studio.rowsCount} baris)
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#c2b8a3]">Sudut Kamera 3D</dt>
                    <dd className="font-semibold text-[#f4efe4]">
                      FOV {studio.defaultFov}°
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-xs leading-relaxed text-[#c2b8a3]">
                  {STUDIO_NOTES[studio.studioType]}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onFilterByStudio(studio.studioType)}
                className="mt-5 inline-flex min-h-10 w-full items-center justify-center border border-[#453821] bg-[#12100c] px-4 py-2 text-xs font-bold uppercase tracking-[0.07em] text-[#f4efe4] transition-colors hover:border-[#ffc24a] hover:bg-[#ffc24a] hover:text-[#0b0b0b]"
              >
                Lihat Film {studio.studioType}
              </button>
            </RevealItem>
          )
        })}
      </div>
    </section>
  )
}
