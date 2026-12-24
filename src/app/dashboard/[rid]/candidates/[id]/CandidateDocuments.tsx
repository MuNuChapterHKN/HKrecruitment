'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  type GroupImperativeHandle,
} from '@/components/ui/resizable';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { AcademicAnalysisResult } from '@/lib/academic/analyze';
import { isActiveAnalysisRequest } from '@/lib/academic/request';
import {
  getApplicantDataComparisons,
  getDataConsistencyOutcome,
  type ApplicantDataForComparison,
} from '@/lib/academic/comparison';
import { getAnalysisExtractionOutcome } from '@/lib/academic/reviewReasons';
import {
  getDocumentLayoutMode,
  type DocumentLayoutMode,
} from '@/lib/documents/layout';
import type {
  AnalysisError,
  AnalysisState,
  CheckUpdate,
  DocumentKind,
} from '@/lib/documents/types';
import { DocumentChecksPanel } from './DocumentChecksPanel';
import { DocumentPreview } from './DocumentPreview';
import { AcademicAnalysisPanel } from './AcademicAnalysisPanel';

type WorkspaceTab = 'checks' | 'analysis' | 'preview';

export function CandidateDocuments({
  applicantId,
  currentUserName,
  studyPathFileId,
  applicant,
}: {
  applicantId: string;
  currentUserName: string;
  studyPathFileId: string;
  applicant: ApplicantDataForComparison;
}) {
  const t = useTranslations('Documents');
  const analysisText = useTranslations('Documents.academic');
  const [selectedDocument, setSelectedDocument] = useState<DocumentKind>('cv');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('checks');
  const [checkUpdates, setCheckUpdates] = useState<
    Record<DocumentKind, (CheckUpdate | null)[]>
  >({
    cv: [null, null, null],
    sp: [null, null, null],
  });
  const [pendingChecks, setPendingChecks] = useState<Set<string>>(
    () => new Set()
  );
  const pendingTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  );
  const [analysisOpen, setAnalysisOpen] = useState(false);
  const [analysisState, setAnalysisState] = useState<AnalysisState>('idle');
  const [analysisRunId, setAnalysisRunId] = useState(0);
  const [analysisResult, setAnalysisResult] =
    useState<AcademicAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<AnalysisError | null>(
    null
  );
  const analysisController = useRef<AbortController | null>(null);
  const outerGroup = useRef<GroupImperativeHandle | null>(null);
  const innerGroup = useRef<GroupImperativeHandle | null>(null);
  const preferredWideLayout = useRef({
    'document-checks': 42,
    'academic-analysis': 58,
  });
  const [availableWidth, setAvailableWidth] = useState(0);
  const layoutRef = useRef<HTMLDivElement>(null);
  const layoutMode: DocumentLayoutMode = getDocumentLayoutMode(availableWidth);
  const wideLayout = layoutMode === 'wide';
  const analysisIdentity = `${applicantId}:${studyPathFileId}`;
  const analysisIdentityRef = useRef(analysisIdentity);
  analysisIdentityRef.current = analysisIdentity;

  useEffect(() => {
    const element = layoutRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setAvailableWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timers = pendingTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    analysisController.current?.abort();
    analysisController.current = null;
    setAnalysisResult(null);
    setAnalysisState('idle');
    setAnalysisError(null);
    setAnalysisOpen(false);
    setActiveTab('checks');
    setSelectedDocument('cv');
  }, [applicantId, studyPathFileId]);

  useEffect(
    () => () => {
      analysisController.current?.abort();
    },
    []
  );

  useEffect(() => {
    if (layoutMode === 'narrow') {
      outerGroup.current?.setLayout(
        activeTab === 'preview'
          ? { 'documents-workspace': 0, 'documents-preview': 100 }
          : { 'documents-workspace': 100, 'documents-preview': 0 }
      );
    }
  }, [activeTab, layoutMode]);

  useEffect(() => {
    if (layoutMode === 'narrow') return;
    outerGroup.current?.setLayout(
      layoutMode === 'intermediate'
        ? { 'documents-workspace': 38, 'documents-preview': 62 }
        : { 'documents-workspace': 38, 'documents-preview': 62 }
    );
    setActiveTab((current) => (current === 'preview' ? 'checks' : current));
  }, [layoutMode]);

  useEffect(() => {
    innerGroup.current?.setLayout(
      layoutMode === 'wide' && analysisOpen
        ? preferredWideLayout.current
        : analysisOpen && activeTab === 'analysis'
          ? { 'document-checks': 0, 'academic-analysis': 100 }
          : { 'document-checks': 100, 'academic-analysis': 0 }
    );
  }, [activeTab, analysisOpen, layoutMode]);

  function setCheck(kind: DocumentKind, index: number, value: boolean) {
    const checkId = `${kind}-document-check-${index}`;
    const nextUpdate = value
      ? { updatedAt: new Date(), updatedBy: currentUserName }
      : null;

    setCheckUpdates((current) => ({
      ...current,
      [kind]: current[kind].map((item, itemIndex) =>
        itemIndex === index ? nextUpdate : item
      ),
    }));
    setPendingChecks((current) => new Set(current).add(checkId));

    clearTimeout(pendingTimers.current.get(checkId));
    pendingTimers.current.set(
      checkId,
      setTimeout(() => {
        setPendingChecks((current) => {
          const next = new Set(current);
          next.delete(checkId);
          return next;
        });
        pendingTimers.current.delete(checkId);
      }, 800)
    );
  }

  async function analyzeStudyPath() {
    analysisController.current?.abort();
    const controller = new AbortController();
    analysisController.current = controller;
    const requestIdentity = analysisIdentity;
    const isCurrentRequest = () =>
      isActiveAnalysisRequest(
        controller,
        analysisController.current,
        requestIdentity,
        analysisIdentityRef.current
      );
    setSelectedDocument('sp');
    setAnalysisOpen(true);
    setActiveTab('analysis');
    setAnalysisRunId((current) => current + 1);
    setAnalysisState('loading');
    setAnalysisResult(null);
    setAnalysisError(null);

    try {
      const response = await fetch(
        `/recruitment/api/applicants/${encodeURIComponent(applicantId)}/documents/sp`,
        { signal: controller.signal, cache: 'no-store' }
      );
      if (!response.ok) {
        if (!isCurrentRequest()) return;
        setAnalysisError('access');
        setAnalysisState('error');
        return;
      }

      const [data, pdfjs, academic] = await Promise.all([
        response.arrayBuffer(),
        import('pdfjs-dist'),
        import('@/lib/academic/analyze'),
      ]);
      if (!isCurrentRequest()) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.mjs',
        import.meta.url
      ).toString();
      const result = await academic.analyzeAcademicPdf(
        new Uint8Array(data),
        pdfjs,
        controller.signal
      );
      if (!isCurrentRequest()) return;
      setAnalysisResult(result);
      setAnalysisState('complete');
    } catch {
      if (!isCurrentRequest()) return;
      setAnalysisError('processing');
      setAnalysisState('error');
    } finally {
      if (analysisController.current === controller) {
        analysisController.current = null;
      }
    }
  }

  function cancelAnalysis() {
    analysisController.current?.abort();
    analysisController.current = null;
    setAnalysisState('cancelled');
  }

  function selectDocument(kind: DocumentKind) {
    setSelectedDocument(kind);
    if (kind === 'cv') {
      setAnalysisOpen(false);
      setActiveTab('checks');
    } else if (analysisResult || analysisState === 'loading') {
      openAnalysisResults();
    }
  }

  function openAnalysisResults() {
    setSelectedDocument('sp');
    setAnalysisOpen(true);
    setActiveTab('analysis');
  }

  function closeAnalysis() {
    setAnalysisOpen(false);
    setActiveTab('checks');
  }

  function selectWorkspaceTab(value: string) {
    const nextTab = value as WorkspaceTab;
    setActiveTab(nextTab);
    if (nextTab === 'analysis') {
      setSelectedDocument('sp');
      setAnalysisOpen(true);
    }
  }

  const comparisons = analysisResult
    ? getApplicantDataComparisons(applicant, analysisResult)
    : null;
  const consistencyOutcome = getDataConsistencyOutcome(
    comparisons ? Object.values(comparisons) : []
  );
  const extractionOutcome = analysisResult
    ? getAnalysisExtractionOutcome(analysisResult)
    : null;
  const tabsList = (
    <TabsList
      variant="line"
      className="max-w-full justify-start gap-1 overflow-x-auto"
    >
      <TabsTrigger value="checks" className="flex-none">
        {t('title')}
      </TabsTrigger>
      {analysisOpen && (
        <TabsTrigger value="analysis" className="flex-none">
          {analysisText('title')}
        </TabsTrigger>
      )}
      {layoutMode === 'narrow' && (
        <TabsTrigger value="preview" className="flex-none">
          {t('pdfTab')}
        </TabsTrigger>
      )}
    </TabsList>
  );

  return (
    <div ref={layoutRef} className="min-w-0">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">{t('sectionTitle')}</h2>
        <p className="text-sm text-muted-foreground">{t('description')}</p>
      </div>
      <Tabs
        value={activeTab}
        onValueChange={selectWorkspaceTab}
        className="min-w-0"
      >
        {layoutMode === 'narrow' && <div className="mb-2">{tabsList}</div>}
        <ResizablePanelGroup
          groupRef={outerGroup}
          orientation="horizontal"
          defaultLayout={{
            'documents-workspace': 38,
            'documents-preview': 62,
          }}
          disabled={layoutMode === 'narrow'}
          className={
            layoutMode === 'narrow'
              ? 'min-w-0 h-auto min-h-[34rem] rounded-xl border bg-card'
              : 'min-w-0 h-[calc(100dvh-20rem)] min-h-[34rem] max-h-[calc(100dvh-10rem)] rounded-xl border bg-card'
          }
        >
          <ResizablePanel
            id="documents-workspace"
            defaultSize="38%"
            minSize={
              layoutMode === 'narrow'
                ? '0px'
                : wideLayout && analysisOpen
                  ? '620px'
                  : '280px'
            }
            aria-label={t('documentControls')}
          >
            <section className="flex h-full min-h-0 min-w-0 flex-col p-2 sm:p-3">
              {layoutMode === 'intermediate' && (
                <div className="mb-1">{tabsList}</div>
              )}
              <ResizablePanelGroup
                groupRef={innerGroup}
                orientation="horizontal"
                defaultLayout={{
                  'document-checks': 100,
                  'academic-analysis': 0,
                }}
                disabled={!wideLayout}
                onLayoutChange={(layout) => {
                  if (
                    wideLayout &&
                    analysisOpen &&
                    layout['document-checks'] > 0 &&
                    layout['academic-analysis'] > 0
                  ) {
                    preferredWideLayout.current = {
                      'document-checks': layout['document-checks'],
                      'academic-analysis': layout['academic-analysis'],
                    };
                  }
                }}
                className={
                  layoutMode === 'narrow'
                    ? 'min-h-[30rem] min-w-0 flex-1'
                    : 'min-h-0 min-w-0 flex-1'
                }
              >
                <ResizablePanel
                  id="document-checks"
                  defaultSize="42%"
                  minSize={wideLayout ? '300px' : '0px'}
                  collapsedSize="0%"
                  collapsible
                  className="min-w-0"
                  aria-hidden={!wideLayout && activeTab !== 'checks'}
                  inert={!wideLayout && activeTab !== 'checks'}
                  aria-label={t('documentControls')}
                >
                  <TabsContent
                    value="checks"
                    forceMount
                    hidden={!wideLayout && activeTab !== 'checks'}
                    role={wideLayout ? 'region' : undefined}
                    aria-label={t('documentControls')}
                    className="h-full min-h-0"
                  >
                    <DocumentChecksPanel
                      applicantId={applicantId}
                      selectedDocument={selectedDocument}
                      onSelectDocument={selectDocument}
                      checkUpdates={checkUpdates}
                      pendingChecks={pendingChecks}
                      onCheck={setCheck}
                      analysisState={analysisState}
                      analysisResult={analysisResult}
                      extractionOutcome={extractionOutcome}
                      consistencyOutcome={consistencyOutcome}
                      analysisError={analysisError}
                      onAnalyze={() => void analyzeStudyPath()}
                      onOpenAnalysis={openAnalysisResults}
                    />
                  </TabsContent>
                </ResizablePanel>

                <ResizableHandle
                  withHandle
                  disabled={!wideLayout || !analysisOpen}
                  aria-label={analysisText('resizePanels')}
                  className={wideLayout ? undefined : 'hidden'}
                />

                <ResizablePanel
                  id="academic-analysis"
                  defaultSize="58%"
                  minSize={wideLayout ? '300px' : '0px'}
                  collapsedSize="0%"
                  collapsible
                  className="min-w-0"
                  aria-hidden={
                    !analysisOpen || (!wideLayout && activeTab !== 'analysis')
                  }
                  inert={
                    !analysisOpen || (!wideLayout && activeTab !== 'analysis')
                  }
                  aria-label={analysisText('title')}
                >
                  <TabsContent
                    value="analysis"
                    forceMount
                    hidden={
                      wideLayout
                        ? !analysisOpen
                        : !analysisOpen || activeTab !== 'analysis'
                    }
                    role={wideLayout ? 'region' : undefined}
                    aria-label={analysisText('title')}
                    className="h-full min-h-0"
                  >
                    <AcademicAnalysisPanel
                      key={analysisRunId}
                      applicant={applicant}
                      comparisons={comparisons}
                      consistencyOutcome={consistencyOutcome}
                      result={analysisResult}
                      state={analysisState}
                      error={analysisError}
                      showTitle={wideLayout}
                      onAnalyze={() => void analyzeStudyPath()}
                      onCancel={cancelAnalysis}
                      onClose={closeAnalysis}
                    />
                  </TabsContent>
                </ResizablePanel>
              </ResizablePanelGroup>
            </section>
          </ResizablePanel>

          <ResizableHandle
            withHandle
            disabled={layoutMode === 'narrow'}
            aria-label={t('resizeDocuments')}
            className={layoutMode === 'narrow' ? 'hidden' : undefined}
          />

          <ResizablePanel
            id="documents-preview"
            defaultSize="62%"
            minSize={layoutMode === 'narrow' ? '0px' : '380px'}
            className="min-w-0"
            aria-hidden={layoutMode === 'narrow' && activeTab !== 'preview'}
            inert={layoutMode === 'narrow' && activeTab !== 'preview'}
            aria-label={t('pdfViewer')}
          >
            <TabsContent
              value="preview"
              forceMount
              hidden={layoutMode === 'narrow' && activeTab !== 'preview'}
              role={layoutMode !== 'narrow' ? 'region' : undefined}
              aria-label={t('pdfViewer')}
              className="h-full min-h-0"
            >
              <DocumentPreview
                applicantId={applicantId}
                studyPathFileId={studyPathFileId}
                selectedDocument={selectedDocument}
                narrow={layoutMode === 'narrow'}
              />
            </TabsContent>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Tabs>
    </div>
  );
}
