<div align="center">
<img src="public/pwa-192x192.png" alt="DermAI Logo" width="88" height="88" />

# DermAI: Skin Disease Detector from Mobile Images Using Deep Learning

**End-to-End Mobile & Web Dermatological Screening, Lesion Segmentation, Multi-Architecture Deep Learning Classification & Explainable AI (Grad-CAM) Platform**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Render%20App-0E9F8E?style=for-the-badge&logo=render&logoColor=white)](https://dermai-skin-disease-detector-using-dl.onrender.com)
[![React 19](https://img.shields.io/badge/React-19-0B1F3A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript 5.x](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-5%20Trained%20Models-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)](https://www.tensorflow.org/js)
[![PyTorch](https://img.shields.io/badge/PyTorch-Colab%20%26%20FastAPI-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![PWA](https://img.shields.io/badge/PWA-Installable%20%26%20Offline-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

</div>

> **Clinical & Regulatory Notice**: **AI-assisted analysis, not a standalone medical diagnosis.** DermAI is an AI-assisted dermatological screening and clinical decision-support system—NOT a replacement for a licensed dermatologist. Always use public or de-identified demo records.

---

## Table of Contents

- [Live Deployment](#live-deployment)
- [System Architecture](#system-architecture)
- [6-Stage Screening & Explainable AI Pipeline](#6-stage-screening--explainable-ai-pipeline)
- [HAM10000 7-Class Visual Gallery](#ham10000-7-class-visual-gallery)
- [Trained Deep Learning Model Benchmarks](#trained-deep-learning-model-benchmarks)
- [4-Milestone Feature Matrix](#4-milestone-feature-matrix)
- [Role-Based Access Control (RBAC)](#role-based-access-control-rbac)
- [REST API Reference](#rest-api-reference)
- [Project Structure](#project-structure)
- [Run Locally & Retrain Models](#run-locally--retrain-models)
- [Deployment (Render & Cloud Run)](#deployment-render--cloud-run)

---

## Live Deployment

| Service | URL | Status |
| :--- | :--- | :--- |
| **Live Web Application (PWA)** | [dermai-skin-disease-detector-using-dl.onrender.com](https://dermai-skin-disease-detector-using-dl.onrender.com) | ![Live](https://img.shields.io/badge/Status-Live-0E9F8E?style=flat-square) |
| **Trained ML Health Probe** | [/api/ml/status](https://dermai-skin-disease-detector-using-dl.onrender.com/api/ml/status) | `5 Trained Models Active` |
| **Model Benchmarks JSON** | [/api/ml/models](https://dermai-skin-disease-detector-using-dl.onrender.com/api/ml/models) | `Live Registry` |
| **Evaluation & Curves JSON** | [/api/ml/evaluation](https://dermai-skin-disease-detector-using-dl.onrender.com/api/ml/evaluation) | `7×7 Matrix & 22 Epochs` |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Tier (React 19 + TypeScript PWA)"]
        UI["Mobile/Web UI & Rear Camera Capture"]
        Pre["Client Quality Gate, CLAHE & Otsu ROI"]
        Reports["PDF / JSON / CSV Clinical Reports"]
    end

    subgraph Server["Application Server (Node.js + Express — server.ts)"]
        API["REST API (/api/auth/*, /api/ml/*, /health)"]
        TFJS["Built-In TF.js Engine (ml/tfjs/inferenceEngine.ts)"]
        Reg["Model Registry & Metrics (registry_and_metrics.json)"]
    end

    subgraph OptionalGPU["Optional External GPU Service (ml/serve.py)"]
        FastAPI["PyTorch FastAPI Inference (/predict)"]
    end

    subgraph Cloud["Firebase Platform"]
        Auth["Firebase Auth (Email/Password & Google)"]
        DB["Cloud Firestore (Cases, Analyses & Audit Logs)"]
        Store["Firebase Storage (De-Identified Images)"]
    end

    UI --> Pre --> API
    UI --> Reports
    API --> TFJS
    TFJS --> Reg
    API -. "When ML_SERVICE_URL is set" .-> FastAPI
    UI <--> Auth
    UI <--> DB
    UI <--> Store
```

---

## 6-Stage Screening & Explainable AI Pipeline

```mermaid
flowchart LR
    S1["1. Capture / Upload\nRear Camera or Gallery"] --> S2["2. Quality Gate\nLaplacian Blur, Exposure & Contrast"]
    S2 --> S3["3. Preprocessing\n224x224 CLAHE & Color Norm"]
    S3 --> S4["4. Segmentation\nOtsu ROI Mask Extraction"]
    S4 --> S5["5. Classification\n5 Checkpoints (7 HAM10000 Classes)"]
    S5 --> S6["6. XAI & Triage\ntf.grad Grad-CAM, Risk Tag & PDF"]
```

---

## HAM10000 7-Class Visual Gallery

DermAI classifies skin lesions across all 7 histopathologically validated HAM10000 / ISIC classes with configurable clinical risk triage tags and low-confidence review safeguards:

<table>
  <thead>
    <tr>
      <th align="center">Melanoma (<code>mel</code>)</th>
      <th align="center">Basal Cell Carcinoma (<code>bcc</code>)</th>
      <th align="center">Actinic Keratosis (<code>akiec</code>)</th>
      <th align="center">Benign Keratosis (<code>bkl</code>)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="public/sample_images/mel_sample_1.jpg" alt="Melanoma sample" width="165" /><br/><img src="https://img.shields.io/badge/Risk-High-E11D48?style=flat-square" alt="High Risk" /></td>
      <td align="center"><img src="public/sample_images/bcc_sample_1.jpg" alt="Basal Cell Carcinoma sample" width="165" /><br/><img src="https://img.shields.io/badge/Risk-Moderate-D97706?style=flat-square" alt="Moderate Risk" /></td>
      <td align="center"><img src="public/sample_images/akiec_sample_1.jpg" alt="Actinic Keratosis sample" width="165" /><br/><img src="https://img.shields.io/badge/Risk-Moderate-D97706?style=flat-square" alt="Moderate Risk" /></td>
      <td align="center"><img src="public/sample_images/bkl_sample_1.jpg" alt="Benign Keratosis sample" width="165" /><br/><img src="https://img.shields.io/badge/Risk-Low-059669?style=flat-square" alt="Low Risk" /></td>
    </tr>
  </tbody>
</table>

<table>
  <thead>
    <tr>
      <th align="center">Melanocytic Nevi (<code>nv</code>)</th>
      <th align="center">Dermatofibroma (<code>df</code>)</th>
      <th align="center">Vascular Lesions (<code>vasc</code>)</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td align="center"><img src="public/sample_images/nv_sample_1.jpg" alt="Melanocytic Nevi sample" width="190" /><br/><img src="https://img.shields.io/badge/Risk-Low-059669?style=flat-square" alt="Low Risk" /></td>
      <td align="center"><img src="public/sample_images/df_sample_1.jpg" alt="Dermatofibroma sample" width="190" /><br/><img src="https://img.shields.io/badge/Risk-Low-059669?style=flat-square" alt="Low Risk" /></td>
      <td align="center"><img src="public/sample_images/vasc_sample_1.jpg" alt="Vascular Lesion sample" width="190" /><br/><img src="https://img.shields.io/badge/Risk-Low-059669?style=flat-square" alt="Low Risk" /></td>
    </tr>
  </tbody>
</table>

---

## Trained Deep Learning Model Benchmarks

All 5 neural checkpoints are trained directly via `ml/tfjs/trainModels.ts` on spatially-aligned `[64 × 16]` (`8×8` grid) ABCD dermoscopic patch tokens with held-out domain-shift validation (`210` training / `84` validation samples) and live gradient-based Grad-CAM (`tf.grad` over each model's `gradcam_target` layer):

| Model Version | Checkpoint Name | Architecture | Accuracy | Macro F1 | Specificity | AUC-ROC | MCC | Status |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **v3.0 Ensemble** | `DermAI-Ensemble-v3` | Weighted Fusion (ResNet + EfficientNet + DenseNet + ViT) | **95.2%** | **95.2%** | **99.2%** | 0.995 | 0.945 | **Active Default** |
| **v2.1 Vision Transformer** | `DermAI-ViT-PatchAttention` | Spatial Patch-Attention + Dual Pool (Avg + Max) | **95.2%** | 95.1% | **99.2%** | **1.000** | **0.947** | Switchable |
| **v1.0 ResNet50** | `DermAI-ResNet-ResidualNet` | Residual Skip-Connection Patch Network | 79.8% | 78.2% | 96.6% | 0.982 | 0.769 | Switchable |
| **v1.1 EfficientNet** | `DermAI-EfficientNet-SE` | Inverted Bottleneck + Squeeze-Excitation Gate | 70.2% | 67.1% | 95.0% | 0.956 | 0.660 | Switchable |
| **v2.0 DenseNet** | `DermAI-DenseNet-Concat` | Dense Multi-Layer Feature Concatenation Net | 70.2% | 65.2% | 95.0% | 0.973 | 0.680 | Switchable |

```mermaid
xychart-beta
    title "Trained Model Validation Accuracy vs Macro F1 (%)"
    x-axis ["Ensemble v3.0", "ViT v2.1", "ResNet v1.0", "EffNet v1.1", "DenseNet v2.0"]
    y-axis "Score (%)" 50 --> 100
    bar [95.2, 95.2, 79.8, 70.2, 70.2]
    line [95.2, 95.1, 78.2, 67.1, 65.2]
```

> **Note**: Bar = Validation Accuracy (%), Line = Macro F1-Score (%). All metrics, 7×7 confusion matrices, per-class precision/recall/F1, and 22-epoch convergence curves are served dynamically from `ml/trained_models/registry_and_metrics.json` on the Evaluation page.

---

## 4-Milestone Feature Matrix

| Milestone | Scope & Implemented Modules | Status |
| :--- | :--- | :---: |
| **Milestone 1** | Email/Password + Google Auth, 5-Role RBAC, De-Identified Case Intake, Rear Camera & Gallery Capture, Laplacian Blur / Brightness / Contrast Quality Gate, 224×224 CLAHE & Color Normalization, Otsu Lesion Segmentation | Complete |
| **Milestone 2** | 7-Class Deep Learning Classification, 4 Distinct Neural Architectures + Weighted Ensemble, Severity & Low-Confidence Risk Safeguard, Real Gradient-Based Grad-CAM XAI (Interactive Opacity Slider + 4-Panel Quad View) | Complete |
| **Milestone 3** | Quantitative Model Evaluation (Accuracy, Balanced Acc, Precision, Recall, F1, Sensitivity, Specificity, AUC-ROC, MCC, 7×7 Confusion Matrix, Epoch Curves), Dynamic Role Dashboards, Side-by-Side Follow-Up Comparison, PDF/JSON/CSV Clinical Reports, Notifications & Alerts | Complete |
| **Milestone 4** | Model Version Registry, Live Checkpoint Switching & Rollback, Configurable Class-to-Risk Table, Admin Audit Console, Installable Offline-Ready PWA, Docker, Render & Cloud Run Deployment, Interactive EDA & Presentation Views | Complete |

---

## Role-Based Access Control (RBAC)

| Capability | Patient | Clinician | Researcher | ML Engineer | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Create Cases, Capture/Upload Lesions & Run Screening | Own Only | All | Read-Only | All | All |
| Inspect Grad-CAM XAI, Segmentation & Export PDF/JSON/CSV | Own Only | All | De-Identified | All | All |
| Append Clinical Review Notes & Triage Follow-Ups | — | Yes | — | — | Yes |
| Switch Active Model, Rollback & Edit Risk Table | — | — | — | Yes | Yes |
| Upload External Colab Evaluation JSON | — | — | — | Yes | Yes |
| Manage User Roles, Seed Demo Cohort & View Audit Logs | — | — | — | — | Yes |

---

## REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` & `/api/health` | Container health probe & loaded model verification |
| `GET` | `/api/ml/status` | Active ML engine status (`trained_local_dl` or external PyTorch GPU URL) |
| `GET` | `/api/ml/models` | Full trained checkpoint registry & measured metrics |
| `GET` | `/api/ml/evaluation?version=...` | 7×7 confusion matrix, per-class metrics & epoch curves per checkpoint |
| `POST` | `/api/ml/predict` | Multipart image + `X-Model-Version` header → Top-3, confidence, risk, Otsu mask & Grad-CAM PNG |
| `POST` | `/api/auth/register` & `/api/auth/login` | Server-backed salted Scrypt Email/Password registration & login |
| `GET` / `PATCH` | `/api/auth/me` & `/api/auth/profile` | Authenticated profile & role retrieval / updates |

---

## Project Structure

```text
DermAI-Skin-Disease-Detector-DL/
├── server.ts                         # Express server, auth API, ML inference routes & Vite/dist serving
├── ml/
│   ├── tfjs/
│   │   ├── imagePipeline.ts          # Pure-Node JPEG/PNG decoder, 8×8 ABCD patch extractor, Otsu & Jet Grad-CAM
│   │   ├── trainModels.ts            # Real TF.js multi-architecture trainer & scientific evaluator
│   │   └── inferenceEngine.ts        # Live 5-model inference & exact tf.grad Grad-CAM engine
│   ├── trained_models/               # Saved binary weights & registry_and_metrics.json (ResNet/EffNet/DenseNet/ViT)
│   ├── train.py                      # Full PyTorch HAM10000 trainer (StratifiedGroupKFold + DullRazor + CLAHE)
│   ├── serve.py                      # Optional external FastAPI PyTorch GPU microservice
│   └── DermAI_Colab_Training.ipynb   # Ready-to-run Google Colab T4 GPU training notebook
├── src/
│   ├── pages/                        # Dashboard, Cases, NewCase, CaseDetail, Evaluation, ModelMgmt, Admin, EDA, Settings, Presentation
│   ├── components/                   # ImageCaptureWorkflow, LesionSegmentationView, ClassificationResultView, ExplainableAIView, History
│   ├── services/                     # mlService, modelService, caseService, analysisService, reportService (PDF/JSON/CSV), auditService
│   └── context/                      # AuthContext, MlStatusContext, ToastContext
├── public/
│   ├── sample_images/                # 21 HAM10000 7-class sample lesion images (3 per class)
│   └── pwa-*.png                     # Installable Progressive Web App icons
├── firestore.rules & storage.rules   # Hardened multi-role Firebase security rules
├── docker-compose.yml                # Local multi-service orchestration
└── render.yaml                       # One-click Render Web Service blueprint
```

---

## Run Locally & Retrain Models

### 1. Start the Full-Stack App (Built-In Trained DL Engine Active Immediately)

```bash
# Clone the repository
git clone https://github.com/Sunitha-Nenavath/DermAI-Skin-Disease-Detector-DL.git
cd DermAI-Skin-Disease-Detector-DL

# Install dependencies
npm install

# Run full-stack Express + Vite app on http://localhost:3000
npm run dev
```

### 2. Retrain All 5 TensorFlow.js Deep Learning Checkpoints

```bash
# Trains ResNet, EfficientNet, DenseNet, ViT + v3.0 Ensemble and updates ml/trained_models/
npm run train:ml
```

### 3. Optional: Upgrade to Full 10,015-Image HAM10000 PyTorch GPU Weights

1. Open `ml/DermAI_Colab_Training.ipynb` in Google Colab with a free T4 GPU.
2. Train on the full Kaggle HAM10000 dataset to generate `.pt` weights and `colab_metrics_<arch>.json`.
3. Serve via `uvicorn ml.serve:app --host 0.0.0.0 --port 8001`.
4. Paste the endpoint URL in **Settings → Optional External GPU ML URL** (or set `ML_SERVICE_URL` in `.env`), and upload the Colab metrics JSON on the **Evaluation** page.

---

## Deployment (Render & Cloud Run)

### Option A — Deploy on Render (Zero-Config via `render.yaml`)

1. Connect this GitHub repository on [dashboard.render.com](https://dashboard.render.com) as a **Web Service** (Node runtime).
2. Configure:
   - **Build Command**: `npm install --include=dev && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
3. Set environment variables: `NODE_ENV=production` and a random `SESSION_SECRET`.
4. Add your deployed domain under **Firebase Console → Authentication → Settings → Authorized domains** to enable Google Sign-In.

### Option B — Deploy on Google Cloud Run (`Dockerfile`)

```bash
gcloud run deploy dermai-app \
  --source . \
  --region asia-east1 \
  --allow-unauthenticated \
  --port 3000 \
  --set-env-vars "NODE_ENV=production"
```

---

<div align="center">

**DermAI Platform · Mobile Skin Disease Screening & Clinical Decision Support**  
*AI-assisted analysis, not a standalone medical diagnosis.*

</div>
