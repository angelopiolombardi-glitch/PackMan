import React, { useState } from 'react';
import { Download, Smartphone, X, Package, CheckCircle2, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { exportAndroidApkProjectZip } from '../utils/apkExporter';

interface ApkInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ApkInstallModal: React.FC<ApkInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [exporting, setExporting] = useState(false);
  const [exportDone, setExportDone] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!isOpen) return null;

  const handleExportZip = async () => {
    setExporting(true);
    setExportError(null);
    setExportDone(false);
    try {
      await exportAndroidApkProjectZip();
      setExportDone(true);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Errore durante la creazione del pacchetto.');
    } finally {
      setExporting(false);
    }
  };

  const handlePwaInstall = async () => {
    if (isIOS) {
      setShowIOSGuide((prev) => !prev);
      return;
    }
    await install();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apk-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#120a24] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-cyan-500 flex items-center justify-center text-white shrink-0">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 id="apk-modal-title" className="text-base font-bold text-white leading-tight">
                Esporta e Installa APK Android
              </h2>
              <p className="text-xs text-slate-400">
                Polo Liceale Scalea-Praia: Fuga dai Professori
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Chiudi finestra APK"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {!isInstalled && (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Installa subito sul dispositivo
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {isInstallable
                      ? 'Installa il gioco a schermo intero nella schermata Home come app Android nativa (WebAPK) con supporto offline.'
                      : isIOS
                        ? 'Aggiungi il gioco alla schermata Home di iPhone/iPad per giocare a schermo intero.'
                        : 'Da Chrome su Android, apri il menu del browser (⋮) e tocca "Installa app" o "Aggiungi a schermata Home" per installare la WebAPK.'}
                  </p>
                </div>
                <Smartphone className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
              </div>

              {(isInstallable || isIOS) && (
                <button
                  onClick={handlePwaInstall}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  {isIOS ? <Share className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                  {isIOS ? 'Istruzioni iOS' : 'Installa App'}
                </button>
              )}

              {showIOSGuide && (
                <div className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs text-slate-200 space-y-1">
                  <p>1. Tocca il pulsante Condividi nella barra di Safari.</p>
                  <p>2. Scorri verso il basso e seleziona Aggiungi alla schermata Home.</p>
                </div>
              )}
            </div>
          )}

          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Pacchetto Progetto Android Studio (.zip)
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Scarica il progetto Android completo (MainActivity WebView hardware-accelerated, icone, Gradle e workflow GitHub Actions) per generare il file app-debug.apk.
                </p>
              </div>
              <Package className="w-5 h-5 text-pink-400 shrink-0 mt-0.5" />
            </div>

            <button
              onClick={handleExportZip}
              disabled={exporting}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-orange-500 hover:from-pink-500 hover:to-orange-400 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              {exporting ? 'Creazione pacchetto in corso...' : 'Scarica Progetto APK (.zip)'}
            </button>

            {exportDone && (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Pacchetto scaricato. Apri la cartella in Android Studio o su GitHub Actions per generare app-debug.apk.</span>
              </div>
            )}

            {exportError && (
              <p className="text-xs text-rose-400">{exportError}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
