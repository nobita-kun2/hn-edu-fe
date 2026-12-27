import { type AxiosProgressEvent } from "axios";
import { api } from "./api";
import type { ApiResponse } from "../types/user.types";

export interface TestimonialDraft {
  author: string;
  authorContext: string;
  quote: string;
  displayOrder: number;
  published: boolean;
  removeImage: boolean;
}

export type Testimonial = Omit<TestimonialDraft, "removeImage"> & { id: number; hasImage: boolean };

function form(draft: TestimonialDraft, image?: File) {
  const body = new FormData();
  body.append("testimonial", new Blob([JSON.stringify(draft)], { type: "application/json" }));
  if (image) body.append("image", image);
  return body;
}

export const testimonialService = {
  published: (signal?: AbortSignal) => api.get<ApiResponse<Testimonial[]>>("/public/get-list-testimonial", { signal })
    .then(({ data }) => data.result),
  list: (signal?: AbortSignal) => api.get<ApiResponse<Testimonial[]>>("/admin/testimonials/get-list-testimonial", { signal })
    .then(({ data }) => data.result),
  create: (draft: TestimonialDraft, image?: File, onUploadProgress?: (event: AxiosProgressEvent) => void) =>
    api.post<ApiResponse<Testimonial>>("/admin/testimonials/create-testimonial", form(draft, image), { onUploadProgress })
      .then(({ data }) => data.result),
  update: (testimonialId: number, draft: TestimonialDraft, image?: File, onUploadProgress?: (event: AxiosProgressEvent) => void) =>
    api.put<ApiResponse<Testimonial>>("/admin/testimonials/update-testimonial", form(draft, image), { onUploadProgress, params: { testimonialId } })
      .then(({ data }) => data.result),
  remove: (testimonialId: number) =>
    api.delete("/admin/testimonials/delete-testimonial", { params: { testimonialId } }),
  image: (testimonialId: number, signal?: AbortSignal) =>
    api.get<Blob>("/admin/testimonials/get-testimonial-image", { params: { testimonialId }, responseType: "blob", signal })
      .then(({ data }) => data),
  publicImage: (testimonialId: number) =>
    api.getUri({ url: "/public/get-testimonial-image", params: { testimonialId } }),
};
