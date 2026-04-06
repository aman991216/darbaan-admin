import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  IndianRupee,
  MapPin,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { Card } from '@/src/components/ui/Card';
import { Button } from '@/src/components/ui/Button';
import { Badge } from '@/src/components/ui/Badge';
import { Skeleton } from '@/src/components/ui/Skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/src/components/ui/DropdownMenu';
import { cn } from '@/src/lib/utils';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuthStore } from '@/src/stores/authStore';
import { toast } from 'sonner';

interface AmenityApiItem {
  amn_key?: string | number;
  amn_ctgry?: string;
  amn_desc?: string;
  open_time?: string;
  close_time?: string;
  amn_paid_svc_ind?: string;
  amn_slot_type?: string;
  fee_per_slot?: Array<Record<string, unknown>> | { amount?: number; currency?: string; deposit?: number } | null;
  amn_multiple_slot_ind?: string;
}

interface AmenityCardData {
  id: string;
  title: string;
  category: string;
  description: string;
  schedule: string;
  pricing: string;
  bookingType: string;
  recurring: string;
  raw: AmenityApiItem;
}

const API_BASE_URL =
  import.meta.env.VITE_AUTH_API_BASE_URL ||
  'https://drb-backend-service.0kwtdyg770jh6.ap-south-1.cs.amazonlightsail.com/api/v1';

const categoryLabelMap: Record<string, string> = {
  GYM: 'Gymnasium',
  SWM: 'Swimming Pool',
};

const slotTypeLabelMap: Record<string, string> = {
  H: 'Hourly',
  F: 'Fixed Slots',
};

const formatFee = (feePerSlot: AmenityApiItem['fee_per_slot']) => {
  if (!feePerSlot) return 'Free';

  if (!Array.isArray(feePerSlot)) {
    const amount = Number(feePerSlot.amount ?? 0);
    return amount > 0 ? `INR ${amount}` : 'Free';
  }

  const firstPaidSlot = feePerSlot.find((slot) => Number((slot as { fee?: unknown }).fee ?? 0) > 0) as
    | { fee?: number | string }
    | undefined;

  if (!firstPaidSlot) return 'Free';

  return `INR ${Number(firstPaidSlot.fee)}`;
};

const mapAmenity = (item: AmenityApiItem): AmenityCardData => ({
  id: String(item.amn_key ?? crypto.randomUUID()),
  title: categoryLabelMap[item.amn_ctgry ?? ''] ?? item.amn_ctgry ?? 'Amenity',
  category: item.amn_ctgry ?? 'N/A',
  description: item.amn_desc || 'No description available.',
  schedule: [item.open_time, item.close_time].filter(Boolean).join(' - ') || 'Not set',
  pricing: item.amn_paid_svc_ind === 'Y' ? formatFee(item.fee_per_slot) : 'Free',
  bookingType: slotTypeLabelMap[item.amn_slot_type ?? ''] ?? item.amn_slot_type ?? 'N/A',
  recurring: item.amn_multiple_slot_ind === 'Y' ? 'Yes' : 'No',
  raw: item,
});

export default function FacilitiesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { societyId } = useParams();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [amenities, setAmenities] = useState<AmenityCardData[]>([]);

  const locationState = location.state as { societyName?: string } | null;

  const societyName = useMemo(() => {
    return typeof locationState?.societyName === 'string'
      ? locationState.societyName
      : 'Selected Society';
  }, [locationState]);

  useEffect(() => {
    const fetchAmenities = async () => {
      if (!societyId) {
        setError('Society not found.');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError('');

        const response = await fetch(
          `${API_BASE_URL}/amenities/?soc_key=${societyId}&page_size=1&per_page=50`,
          {
            headers: {
              'Content-Type': 'application/json',
              ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            },
          },
        );

        const result = await response.json().catch(() => null);
        console.log('Fetched amenities response:', { status: response.status, result });

        if (!response.ok) {
          throw new Error(result?.detail || result?.message || 'Failed to fetch amenities');
        }

        const amenityList = Array.isArray(result?.data?.data)
          ? result.data.data
          : Array.isArray(result?.data)
            ? result.data
            : Array.isArray(result)
              ? result
              : [];

        setAmenities(amenityList.map(mapAmenity));
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : 'Failed to fetch amenities');
      } finally {
        setIsLoading(false);
      }
    };

    void fetchAmenities();
  }, [accessToken, societyId]);

  const handleEditAmenity = (amenity: AmenityCardData) => {
    navigate(`/registration/edit-amenity/${amenity.id}`, {
      state: { amenity: amenity.raw, societyId },
    });
  };

  const handleDeleteAmenity = async (amenity: AmenityCardData) => {
    const confirmed = window.confirm(`Delete ${amenity.title}? This action cannot be undone.`);
    if (!confirmed) return;

    try {
      const response = await fetch(`${API_BASE_URL}/amenities/${amenity.id}/`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });

      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.detail || result?.message || 'Failed to delete amenity');
      }

      setAmenities((current) => current.filter((item) => item.id !== amenity.id));
      toast.success('Amenity deleted successfully!');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete amenity');
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-primary rounded-full text-primary-foreground shadow-lg shadow-primary/20">
            <Building2 size={28} />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{societyName} Amenities</h1>
            <p className="text-muted-foreground mt-1">Manage and monitor amenities registered for this society.</p>
          </div>
        </div>
        <div className="flex gap-3">
          <Button size="sm" variant="outline" className="h-9" onClick={() => navigate('/society')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Societies
          </Button>
          <Button
            size="sm"
            className="h-9"
            onClick={() => navigate('/registration/add-amenity', { state: { societyId } })}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Amenity
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
          {[...Array(4)].map((_, index) => (
            <Card key={index} className="p-6 space-y-6">
              <div className="space-y-3">
                <Skeleton className="h-6 w-2/3" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-16 w-full" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            </Card>
          ))}
        </div>
      ) : error ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-500/10 text-danger-500">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">Unable to load amenities</h3>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        </Card>
      ) : amenities.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Building2 className="h-7 w-7" />
          </div>
          <h3 className="text-lg font-semibold text-foreground">No amenities found</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            This society does not have any registered amenities yet.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
          {amenities.map((amenity) => (
            <Card key={amenity.id} className="p-6 hover:shadow-md transition-all">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className={cn('p-4 rounded-2xl shrink-0', 'text-primary bg-primary/10')}>
                    <Building2 size={28} />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xl font-bold">{amenity.title}</h3>
                      <Badge variant="outline" className="text-[10px] font-bold uppercase tracking-wider">
                        {amenity.category}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
                      {amenity.description}
                    </p>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full bg-primary/10 text-primary hover:bg-primary/15">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => handleEditAmenity(amenity)}>
                      <Pencil className="mr-2 h-4 w-4 text-primary" />
                      Edit Amenity
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleDeleteAmenity(amenity)}
                      className="text-danger-600 focus:text-danger-700"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Amenity
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-4 border-t border-border pt-6">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Schedule</p>
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Clock size={14} className="text-muted-foreground" />
                    {amenity.schedule}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Pricing</p>
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <IndianRupee size={14} className="text-muted-foreground" />
                    {amenity.pricing}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Booking Type</p>
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Users size={14} className="text-muted-foreground" />
                    {amenity.bookingType}
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Recurring</p>
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    {amenity.recurring === 'Yes' ? (
                      <CheckCircle2 size={14} className="text-emerald-500" />
                    ) : (
                      <MapPin size={14} className="text-muted-foreground" />
                    )}
                    {amenity.recurring}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
