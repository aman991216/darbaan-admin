import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Hash,
  Home,
  Layers3,
  RefreshCcw,
  Ruler,
  SquareStack,
} from 'lucide-react';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Label } from '@/src/components/ui/Label';
import { Progress } from '@/src/components/ui/Progress';
import { cn } from '@/src/lib/utils';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuthStore } from '@/src/stores/authStore';

const step1Schema = z.object({
  societyId: z.string().min(1, 'Please select a society'),
  flatFloor: z.string().min(1, 'Floor is required'),
  flatNumber: z.string().min(1, 'Flat number is required'),
  flatType: z.string().min(1, 'Flat type is required'),
});

const step2Schema = z.object({
  flatTower: z.string().min(1, 'Flat tower is required'),
  flatArea: z.string().refine((val) => !Number.isNaN(Number(val)) && Number(val) > 0, 'Enter a valid flat area'),
  openArea: z.string().refine((val) => !Number.isNaN(Number(val)) && Number(val) >= 0, 'Enter a valid open area'),
});

const fullSchema = step1Schema.merge(step2Schema);
type FormData = z.infer<typeof fullSchema>;

interface SocietyOption {
  id: string;
  name: string;
}

interface SocietyApiItem {
  soc_key?: string | number;
  full_nm?: string;
  short_nm?: string;
}

interface FlatDetail {
  flat_key?: string | number;
  soc_key?: string | number;
  flat_flr?: string | number;
  flat_no?: string;
  flat_type?: string;
  flat_tower?: string;
  flat_area_in_sqft?: string | number;
  open_area_in_sqft?: string | number;
}

const API_BASE_URL =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'https://drb-backend-service.0kwtdyg770jh6.ap-south-1.cs.amazonlightsail.com/api/v1';

const FLATS_EDIT_API_BASE_URL =
  'https://container-service-1.jgv0f2p99cm9i.ap-south-1.cs.amazonlightsail.com/api/societies';

const FLAT_TYPE_OPTIONS = [
  { value: '1BHK', label: '1 BHK' },
  { value: '2BHK', label: '2 BHK' },
  { value: '3BHK', label: '3 BHK' },
  { value: '4BHK', label: '4 BHK' },
  { value: 'STUDIO', label: 'Studio' },
];

const STEPS = [
  { id: 0, title: 'Basic Flat Info', icon: Home },
  { id: 1, title: 'Area & Tower', icon: Ruler },
];

const mapSocietyOption = (item: SocietyApiItem): SocietyOption => ({
  id: String(item.soc_key ?? ''),
  name: item.full_nm ?? item.short_nm ?? 'Unnamed Society',
});

const buildFlatPayload = (data: FormData) => ({
  soc_key: data.societyId,
  flat_flr: data.flatFloor,
  flat_no: data.flatNumber,
  flat_type: data.flatType,
  flat_tower: data.flatTower,
  flat_area_in_sqft: Number(data.flatArea),
  open_area_in_sqft: Number(data.openArea),
});

const applyFlatFormValues = (
  flat: FlatDetail,
  fallbackSocietyId: string | undefined,
  resetForm: (values: FormData) => void,
) => {
  resetForm({
    societyId: String(flat.soc_key ?? fallbackSocietyId ?? ''),
    flatFloor: String(flat.flat_flr ?? ''),
    flatNumber: flat.flat_no || '',
    flatType: flat.flat_type || '2BHK',
    flatTower: flat.flat_tower || '',
    flatArea: String(flat.flat_area_in_sqft ?? ''),
    openArea: String(flat.open_area_in_sqft ?? 0),
  });
};

export default function AddFlatPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { flatId } = useParams();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [currentStep, setCurrentStep] = useState(0);
  const [submissionState, setSubmissionState] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [societies, setSocieties] = useState<SocietyOption[]>([]);
  const [societiesLoading, setSocietiesLoading] = useState(true);
  const isEditMode = Boolean(flatId);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    trigger,
    watch,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(fullSchema),
    mode: 'onChange',
    defaultValues: {
      societyId: '',
      flatFloor: '',
      flatNumber: '',
      flatType: '2BHK',
      flatTower: '',
      flatArea: '',
      openArea: '0',
    },
  });

  useEffect(() => {
    const fetchSocieties = async () => {
      try {
        setSocietiesLoading(true);

        const response = await fetch(`${API_BASE_URL}/societies/?page=1&per_page=100`, {
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
        });

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(result?.detail || result?.message || 'Failed to fetch societies');
        }

        const societyList = Array.isArray(result?.data?.data)
          ? result.data.data
          : Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result)
              ? result
              : [];

        setSocieties(societyList.map(mapSocietyOption).filter((item) => item.id));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to load societies');
      } finally {
        setSocietiesLoading(false);
      }
    };

    void fetchSocieties();
  }, [accessToken]);

  useEffect(() => {
    const state = location.state as { societyId?: string; flat?: FlatDetail } | null;

    if (isEditMode && state?.flat) {
      applyFlatFormValues(state.flat, state?.societyId, reset);
      return;
    }

    if (state?.societyId) {
      setValue('societyId', state.societyId, { shouldValidate: true });
    }
  }, [isEditMode, location.state, reset, setValue]);

  const handleNext = async () => {
    const fieldsToValidate =
      currentStep === 0
        ? ['societyId', 'flatFloor', 'flatNumber', 'flatType']
        : ['flatTower', 'flatArea', 'openArea'];

    const isStepValid = await trigger(fieldsToValidate as Array<keyof FormData>);
    if (isStepValid) {
      setCurrentStep((prev) => Math.min(prev + 1, STEPS.length - 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSubmit = async (data: FormData) => {
    setSubmissionState('submitting');

    try {
      const response = await fetch(
        isEditMode && flatId
          ? `${FLATS_EDIT_API_BASE_URL}/flats/${flatId}/`
          : `${API_BASE_URL}/flats/`,
        {
        method: isEditMode ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(buildFlatPayload(data)),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.detail ||
            result?.error ||
            (isEditMode ? 'Failed to update flat' : 'Failed to add flat'),
        );
      }

      toast.success(isEditMode ? 'Flat updated successfully!' : 'Flat added successfully!');
      setSubmissionState('success');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : isEditMode
            ? 'Unable to update flat'
            : 'Unable to save flat',
      );
      setSubmissionState('error');
    }
  };

  const watchStep1 = watch(['societyId', 'flatFloor', 'flatNumber', 'flatType']);
  const watchStep2 = watch(['flatTower', 'flatArea', 'openArea']);

  const isCurrentStepFilled = () => {
    if (currentStep === 0) return watchStep1.every(Boolean);
    if (currentStep === 1) return watchStep2.every(Boolean);
    return true;
  };

  if (submissionState === 'success') {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', bounce: 0.5 }}
          className="h-24 w-24 bg-success-500/10 text-success-500 rounded-full flex items-center justify-center mb-6"
        >
          <CheckCircle2 className="h-12 w-12" />
        </motion.div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">
          {isEditMode ? 'Flat updated successfully' : 'Flat added successfully'}
        </h1>
        <p className="text-muted-foreground mb-8 max-w-md">
          {isEditMode
            ? 'The flat details have been updated for this society.'
            : 'The flat has been registered and linked to the selected society.'}
        </p>
        <Button size="lg" onClick={() => navigate('/homes')} className="w-full sm:w-auto px-8">
          Go to Homes <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto pb-24 pt-4 sm:pt-8 px-4 sm:px-6">
      <AnimatePresence>
        {submissionState === 'error' && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mb-6 p-4 bg-danger-50 border border-danger-200 text-danger-800 rounded-xl flex items-start gap-3 shadow-sm"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold">Unable to save flat. Try again.</h3>
              <p className="text-xs mt-1 opacity-90">There was a problem connecting to the server.</p>
            </div>
            <Button size="sm" variant="outline" className="h-8 text-xs shrink-0" onClick={() => setSubmissionState('idle')}>
              <RefreshCcw className="mr-2 h-3 w-3" /> Retry
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mb-8 space-y-4">
        <div className="flex items-center justify-between text-sm font-medium text-muted-foreground">
          <span>Step {currentStep + 1} of {STEPS.length}</span>
          <span>{Math.round(((currentStep + 1) / STEPS.length) * 100)}% Completed</span>
        </div>
        <Progress value={((currentStep + 1) / STEPS.length) * 100} className="h-2" />

        <div className="flex items-center gap-3 mt-6">
          <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
            {React.createElement(STEPS[currentStep].icon, { className: 'h-5 w-5' })}
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {isEditMode ? 'Edit Flat' : 'Add Flat'}
            </h1>
            <p className="text-sm text-muted-foreground">{STEPS[currentStep].title}</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="space-y-6"
          >
            {currentStep === 0 && (
              <Card className="p-6 space-y-6 border-border/50 shadow-sm">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="societyId">Society <span className="text-danger-500">*</span></Label>
                    <div className="relative">
                      <select
                        id="societyId"
                        className={cn(
                          'flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 appearance-none transition-all duration-200',
                          errors.societyId ? 'border-danger-500 focus-visible:ring-danger-500' : '',
                        )}
                        {...register('societyId')}
                      >
                        <option value="" disabled>
                          {societiesLoading ? 'Loading societies...' : 'Select a society...'}
                        </option>
                        {societies.map((society) => (
                          <option key={society.id} value={society.id}>
                            {society.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    {errors.societyId && <p className="text-xs text-danger-500">{errors.societyId.message}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="flatFloor">Floor <span className="text-danger-500">*</span></Label>
                      <Input
                        id="flatFloor"
                        placeholder="e.g. 10"
                        leftIcon={<Layers3 className="h-4 w-4" />}
                        {...register('flatFloor')}
                        error={errors.flatFloor?.message}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="flatNumber">Flat No <span className="text-danger-500">*</span></Label>
                      <Input
                        id="flatNumber"
                        placeholder="e.g. A-1002"
                        leftIcon={<Hash className="h-4 w-4" />}
                        {...register('flatNumber')}
                        error={errors.flatNumber?.message}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="flatType">Flat Type <span className="text-danger-500">*</span></Label>
                    <div className="relative">
                      <select
                        id="flatType"
                        className={cn(
                          'flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 appearance-none transition-all duration-200',
                          errors.flatType ? 'border-danger-500 focus-visible:ring-danger-500' : '',
                        )}
                        {...register('flatType')}
                      >
                        {FLAT_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {errors.flatType && <p className="text-xs text-danger-500">{errors.flatType.message}</p>}
                  </div>
                </div>
              </Card>
            )}

            {currentStep === 1 && (
              <Card className="p-6 space-y-6 border-border/50 shadow-sm">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="flatTower">Flat Tower <span className="text-danger-500">*</span></Label>
                    <Input
                      id="flatTower"
                      placeholder="e.g. Tower A"
                      leftIcon={<Building2 className="h-4 w-4" />}
                      {...register('flatTower')}
                      error={errors.flatTower?.message}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="flatArea">Flat Area (sq ft) <span className="text-danger-500">*</span></Label>
                      <Input
                        id="flatArea"
                        type="number"
                        inputMode="numeric"
                        placeholder="e.g. 1250"
                        leftIcon={<Ruler className="h-4 w-4" />}
                        {...register('flatArea')}
                        error={errors.flatArea?.message}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="openArea">Open Area (sq ft) <span className="text-danger-500">*</span></Label>
                      <Input
                        id="openArea"
                        type="number"
                        inputMode="numeric"
                        placeholder="e.g. 120"
                        leftIcon={<SquareStack className="h-4 w-4" />}
                        {...register('openArea')}
                        error={errors.openArea?.message}
                      />
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/95 backdrop-blur-md border-t border-border z-40 lg:sticky lg:bg-transparent lg:border-t-0 lg:p-0 lg:mt-8">
          <div className="max-w-xl mx-auto flex items-center justify-between gap-4">
            {currentStep > 0 ? (
              <Button type="button" variant="outline" onClick={handleBack} className="w-full sm:w-auto h-11">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {currentStep < STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={handleNext}
                disabled={!isCurrentStepFilled()}
                className="w-full sm:w-auto sm:ml-auto px-8 h-11"
              >
                Continue <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={!isCurrentStepFilled() || submissionState === 'submitting'}
                isLoading={submissionState === 'submitting'}
                className="w-full sm:w-auto sm:ml-auto px-8 h-11"
              >
                {isEditMode ? 'Update Flat' : 'Save Flat'} <CheckCircle2 className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
