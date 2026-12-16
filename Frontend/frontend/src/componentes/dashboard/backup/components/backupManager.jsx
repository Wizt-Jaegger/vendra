import React, { useState, useRef, useEffect } from "react";
import { Download, UploadCloud, Database, AlertTriangle, FileBox, CheckCircle2 } from "lucide-react";
import axios from "axios";
import { getApiBaseUrl } from "../../../../config";
import { useLanguage } from "../../../../LanguageContext";
import { useFeedback } from "../../../../context/feedbackStore";
import { clearApiCache } from "../../../../cache";
import "../styles/backup.css";

/**
 * Administrador de descarga y restauración completa de copias de seguridad (.backup).
 */
const BackupManager = () => {
  const { dict } = useLanguage();
  const { confirm } = useFeedback();
  const bk = dict.backup;

  const [selectedFile, setSelectedFile] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isLoadingDownload, setIsLoadingDownload] = useState(false);
  const [isLoadingRestore, setIsLoadingRestore] = useState(false);
  const fileInputRef = useRef(null);
  const [isDark, setIsDark] = useState(() => localStorage.getItem("theme") === "dark");

  useEffect(() => {
    const checkTheme = () => setIsDark(localStorage.getItem("theme") === "dark");
    const interval = setInterval(checkTheme, 500);
    window.addEventListener("storage", checkTheme);
    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", checkTheme);
    };
  }, []);

  const handleDownload = async () => {
    try {
      setIsLoadingDownload(true);
      setStatusMessage(bk.generatingMsg);

      const response = await axios.get(`${getApiBaseUrl()}/backup/download`, {
        responseType: "blob",
      });

      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `respaldo_sistema_${new Date().getTime()}.backup`;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setStatusMessage(bk.downloadedMsg);
    } catch (error) {
      setStatusMessage(bk.downloadErrMsg);
      console.error(error);
    } finally {
      setIsLoadingDownload(false);
    }
  };

  const handleFileChange = (event) => {
    if (event.target.files && event.target.files.length > 0) {
      setSelectedFile(event.target.files[0]);
    }
  };

  const handleRestore = async () => {
    if (!selectedFile) {
      setStatusMessage(bk.selectFileErr);
      return;
    }

    const confirmed = await confirm({ message: bk.restoreConfirm, destructive: true });
    if (!confirmed) return;

    const formData = new FormData();
    formData.append("backup_file", selectedFile);

    try {
      setIsLoadingRestore(true);
      setStatusMessage(bk.restoringMsg);

      await axios.post(`${getApiBaseUrl()}/backup/restore`, formData, {
        headers: { Accept: "application/json" },
      });

      clearApiCache();
      setStatusMessage(bk.restoredMsg);
      setSelectedFile(null);
    } catch (error) {
      console.error("Detalle del error:", error.response?.data || error.message);
      if (error.response?.status === 422) {
        setStatusMessage(bk.invalidFileErr);
      } else if (error.response?.status === 413) {
        setStatusMessage(bk.tooLargeErr);
      } else {
        setStatusMessage(error.response?.data?.error || bk.restoreErr);
      }
    } finally {
      setIsLoadingRestore(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith(".backup")) {
        setSelectedFile(file);
      } else {
        setStatusMessage(bk.invalidExtensionErr);
      }
    }
  };

  return (
    <div className={`backup-main-container ${isDark ? "dark-mode" : ""}`}>
      <div className="glass-card-backup">
        <div className="backup-header">
          <div className="header-icon-wrapper">
            <Database size={32} />
          </div>
          <div className="header-text">
            <h2>{bk.headerTitle}</h2>
            <p>{bk.headerSub}</p>
          </div>
        </div>

        {statusMessage && <div className="status-message">{statusMessage}</div>}

        <div className="backup-grid">
          <div className="action-panel export-panel">
            <div className="panel-info">
              <h3>{bk.createTitle}</h3>
              <p>{bk.createDesc}</p>
            </div>

            <div className="panel-action">
              <button className="btn-glass-primary" onClick={handleDownload} disabled={isLoadingDownload}>
                {isLoadingDownload ? <span className="loader"></span> : <Download size={20} />}
                {bk.downloadBtn}
              </button>
            </div>
          </div>

          <div className="backup-divider"></div>

          <div className="action-panel import-panel">
            <div className="panel-info">
              <h3 className="danger-text">
                <AlertTriangle size={20} /> {bk.restoreTitle}
              </h3>
              <p>{bk.restoreDesc}</p>
            </div>

            <div className="panel-action">
              <div
                className={`file-drop-zone ${isDragging ? "dragging" : ""} ${selectedFile ? "has-file" : ""}`}
                onClick={() => fileInputRef.current.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                }}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  accept=".backup"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />

                {selectedFile ? (
                  <div className="file-selected-state">
                    <CheckCircle2 size={32} className="success-icon" />
                    <p className="file-name">{selectedFile.name}</p>
                    <span className="file-size">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
                    <p className="change-file-text">{bk.changeFileText}</p>
                  </div>
                ) : (
                  <div className="file-empty-state">
                    <UploadCloud size={36} className="upload-icon" />
                    <p>{bk.dropZoneText}</p>
                  </div>
                )}
              </div>

              <button
                className="btn-glass-danger"
                onClick={handleRestore}
                disabled={!selectedFile || isLoadingRestore}
              >
                {isLoadingRestore ? <span className="loader"></span> : <FileBox size={20} />}
                {bk.restoreBtn}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BackupManager;
