import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LocationDto, LocationSuggestionDto } from "@oviyam/shared";
import { ArrowRight, Check, MapPin, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { del, get, patch, post } from "../lib/api";
import { dateLabel } from "../lib/format";
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Input,
  Panel,
  Skeleton,
  Textarea,
  useToast,
} from "../components/ui";
import { PhotoFrame } from "../components/domain";

const blankForm = {
  name: "",
  category: "Outdoor",
  distanceKm: "0",
  shootTypes: "",
  tag: "",
  description: "",
  accessNote: "",
  imageUrl: "",
};

type FormState = typeof blankForm;

export function AdminLocations() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const formPanel = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState<FormState>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [suggestionId, setSuggestionId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LocationDto | null>(null);

  const locations = useQuery({
    queryKey: ["locations"],
    queryFn: () => get<LocationDto[]>("/meta/locations"),
  });
  const suggestions = useQuery({
    queryKey: ["admin", "location-suggestions"],
    queryFn: () => get<LocationSuggestionDto[]>("/admin/location-suggestions"),
  });

  function resetForm() {
    setForm(blankForm);
    setEditingId(null);
    setSuggestionId(null);
  }

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ["locations"] });
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
  }

  function showForm() {
    window.requestAnimationFrame(() =>
      formPanel.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        distanceKm: Number(form.distanceKm) || 0,
        shootTypes: form.shootTypes
          .split(",")
          .map((type) => type.trim())
          .filter(Boolean),
        tag: form.tag.trim(),
        description: form.description.trim(),
        accessNote: form.accessNote.trim(),
        imageUrl: form.imageUrl.trim(),
      };
      if (suggestionId) return post(`/admin/location-suggestions/${suggestionId}/approve`, payload);
      if (editingId) return patch(`/admin/locations/${editingId}`, payload);
      return post("/admin/locations", payload);
    },
    onSuccess: () => {
      const wasSuggestion = Boolean(suggestionId);
      const wasEditing = Boolean(editingId);
      refresh();
      resetForm();
      toast.push({
        title: wasSuggestion ? "Suggestion added" : wasEditing ? "Location updated" : "Location added",
        body: wasSuggestion
          ? "The place is now live and the studio has been notified."
          : "The public locations page reflects the change immediately.",
      });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not save the location",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => del(`/admin/locations/${id}`),
    onSuccess: () => {
      refresh();
      setDeleteTarget(null);
      if (editingId && deleteTarget?.id === editingId) resetForm();
      toast.push({ title: "Location removed", body: "It no longer appears on the public page." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not remove the location",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  const dismiss = useMutation({
    mutationFn: (id: string) => post(`/admin/location-suggestions/${id}/reject`),
    onSuccess: () => {
      refresh();
      toast.push({ title: "Suggestion dismissed", body: "The studio can see that it was reviewed." });
    },
    onError: (error: unknown) =>
      toast.push({
        tone: "error",
        title: "Could not dismiss the suggestion",
        body: error instanceof Error ? error.message : undefined,
      }),
  });

  function edit(location: LocationDto) {
    setEditingId(location.id);
    setSuggestionId(null);
    setForm({
      name: location.name,
      category: location.category,
      distanceKm: String(location.distanceKm),
      shootTypes: location.shootTypes.join(", "),
      tag: location.tag ?? "",
      description: location.description ?? "",
      accessNote: location.accessNote ?? "",
      imageUrl: location.imageUrl ?? "",
    });
    showForm();
  }

  function useSuggestion(suggestion: LocationSuggestionDto) {
    setEditingId(null);
    setSuggestionId(suggestion.id);
    setForm({
      ...blankForm,
      name: suggestion.name,
      description: suggestion.note ?? "",
      tag: "Studio suggestion",
    });
    showForm();
  }

  const pending = suggestions.data ?? [];
  const items = locations.data ?? [];
  const saveDisabled = form.name.trim().length < 2 || form.category.trim().length < 2 || save.isPending;

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight sm:text-[38px]">Shoot locations</h1>
          <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-ink-2">
            Publish the places customers can pick for a shoot. Changes go live immediately; review a
            studio suggestion, add the details, and it appears alongside the rest.
          </p>
        </div>
        <Link
          to="/locations"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-marigold-deep hover:underline"
        >
          View public page <ArrowRight className="h-3 w-3" aria-hidden />
        </Link>
      </div>

      <Panel className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-[20px]">
            <Sparkles className="h-4 w-4 text-marigold-deep" aria-hidden />
            Studio suggestions
          </h2>
          {pending.length > 0 && (
            <span className="text-[11px] font-semibold text-marigold-deep">{pending.length} waiting</span>
          )}
        </div>
        {suggestions.isLoading ? (
          <Skeleton className="mt-3 h-16 w-full rounded-[10px]" />
        ) : pending.length === 0 ? (
          <p className="mt-2 rounded-[10px] bg-paper px-3 py-2.5 text-[12px] leading-relaxed text-ink-2">
            Nothing waiting. Photographers can suggest a place while applying to join.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {pending.map((suggestion) => (
              <li key={suggestion.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{suggestion.name}</p>
                  <p className="mt-0.5 text-[11px] text-ink-3">
                    {suggestion.studio} · submitted {dateLabel(suggestion.submittedAt)}
                  </p>
                  {suggestion.note && (
                    <p className="mt-1 max-w-[60ch] text-[12px] leading-relaxed text-ink-2">{suggestion.note}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <Button size="sm" variant="secondary" onClick={() => useSuggestion(suggestion)}>
                    <Plus className="h-3.5 w-3.5" /> Add details
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={dismiss.isPending && dismiss.variables === suggestion.id}
                    onClick={() => dismiss.mutate(suggestion.id)}
                  >
                    <X className="h-3.5 w-3.5" /> Dismiss
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div ref={formPanel}>
          <Panel>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[20px]">
                  {editingId ? "Edit location" : suggestionId ? "Add suggested location" : "Add a location"}
                </h2>
                <p className="mt-0.5 text-[12px] text-ink-2">
                  {suggestionId
                    ? "Fill in the details, then save to publish it and reply to the studio."
                    : "Only the name and category are required. An image is optional."}
                </p>
              </div>
              {(editingId || suggestionId) && (
                <Button size="sm" variant="ghost" onClick={resetForm}>
                  Cancel
                </Button>
              )}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Place name" htmlFor="location-name" className="sm:col-span-2">
                <Input
                  id="location-name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Omalur mango orchard"
                />
              </Field>
              <Field label="Category" htmlFor="location-category">
                <Input
                  id="location-category"
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value })}
                  placeholder="Viewpoint, Temple, Garden…"
                />
              </Field>
              <Field label="Distance from Salem (km)" htmlFor="location-distance">
                <Input
                  id="location-distance"
                  type="number"
                  min={0}
                  max={500}
                  value={form.distanceKm}
                  onChange={(event) => setForm({ ...form, distanceKm: event.target.value })}
                />
              </Field>
              <Field label="Tag" htmlFor="location-tag" className="sm:col-span-2" hint="The short label on the photo.">
                <Input
                  id="location-tag"
                  value={form.tag}
                  onChange={(event) => setForm({ ...form, tag: event.target.value })}
                  placeholder="Dramatic landscapes"
                />
              </Field>
              <Field label="Description" htmlFor="location-description" className="sm:col-span-2" hint="What kind of photographs it suits.">
                <Input
                  id="location-description"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  placeholder="For dramatic landscape portraits."
                />
              </Field>
              <Field label="Shoot types" htmlFor="location-shoot-types" className="sm:col-span-2" hint="Separate with commas.">
                <Input
                  id="location-shoot-types"
                  value={form.shootTypes}
                  onChange={(event) => setForm({ ...form, shootTypes: event.target.value })}
                  placeholder="Pre-wedding, Fashion & portfolio"
                />
              </Field>
              <Field
                label="Image URL"
                htmlFor="location-image"
                className="sm:col-span-2"
                hint="A path such as /locations/name.webp, or an https image."
              >
                <Input
                  id="location-image"
                  value={form.imageUrl}
                  onChange={(event) => setForm({ ...form, imageUrl: event.target.value })}
                  placeholder="/locations/example.webp"
                />
              </Field>
              <Field label="Access note" htmlFor="location-access" className="sm:col-span-2">
                <Textarea
                  id="location-access"
                  className="min-h-[80px]"
                  value={form.accessNote}
                  onChange={(event) => setForm({ ...form, accessNote: event.target.value })}
                  placeholder="Entry ticket, timings, permissions…"
                />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
              <p className="text-[11px] text-ink-3">Saved changes appear on the public page immediately.</p>
              <Button loading={save.isPending} disabled={saveDisabled} onClick={() => save.mutate()}>
                <Check className="h-3.5 w-3.5" />
                {editingId ? "Save changes" : suggestionId ? "Publish suggestion" : "Add location"}
              </Button>
            </div>
          </Panel>
        </div>

        <Panel>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[20px]">Published locations</h2>
            <span className="text-[11px] text-ink-3">
              {locations.isLoading ? "Loading" : `${items.length} places`}
            </span>
          </div>
          {locations.isLoading ? (
            <div className="mt-3 space-y-2">
              <Skeleton className="h-16 w-full rounded-[10px]" />
              <Skeleton className="h-16 w-full rounded-[10px]" />
              <Skeleton className="h-16 w-full rounded-[10px]" />
            </div>
          ) : items.length === 0 ? (
            <div className="mt-3">
              <EmptyState
                icon={<MapPin className="h-5 w-5" />}
                title="No locations yet"
                body="Add the first place with the form beside this list."
              />
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {items.map((location) => (
                <li key={location.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="w-[72px] shrink-0">
                    <PhotoFrame
                      src={location.imageUrl}
                      alt={location.name}
                      ratio="3/2"
                      label={location.name}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-ink">{location.name}</p>
                    <p className="mt-0.5 truncate text-[11px] text-ink-3">
                      {location.category} · {location.distanceKm} km
                      {location.tag ? ` · ${location.tag}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${location.name}`}
                      onClick={() => edit(location)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${location.name}`}
                      onClick={() => setDeleteTarget(location)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-temple" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Remove this location?"
        description="It disappears from the public locations page immediately. Existing bookings that mention it are not affected."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => deleteTarget && remove.mutate(deleteTarget.id)}
            >
              Remove location
            </Button>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed text-ink-2">
          <span className="font-semibold text-ink">{deleteTarget?.name}</span> will no longer be offered
          to customers.
        </p>
      </Dialog>
    </div>
  );
}
