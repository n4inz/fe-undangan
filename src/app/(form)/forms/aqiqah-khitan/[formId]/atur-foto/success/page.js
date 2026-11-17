"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Images, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { appendFormQuery } from "@/lib/formNavigation";
import { ensureAqiqahKhitanThumbnail } from "@/lib/aqiqahKhitanThumbnail";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { checkFormAk } from "@/utils/checkForm";
import { useOrderBrand } from "@/components/reseller/useResellerBrand";
import ResellerBrandBanner from "@/components/reseller/ResellerBrandBanner";
import PaymentModalAk from "./PaymentModalAk";

export default function SuccessAk({ params }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [readyFormId, setReadyFormId] = useState(null);
  const [thumbnailError, setThumbnailError] = useState("");
  const [retryAttempt, setRetryAttempt] = useState(0);
  const { brand, isReseller, adminPhone, loading: brandLoading, error: brandError } = useOrderBrand({
    type: "aqiqah-khitan",
    formId: params.formId,
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setThumbnailError("");
    setReadyFormId(null);
    setForm(null);

    const fetchForm = async () => {
      try {
        const { data, error } = await checkFormAk(params.formId);
        if (!active || controller.signal.aborted) return;

        if (error || !data?.form) {
          router.replace("/");
          return;
        }

        await ensureAqiqahKhitanThumbnail(params.formId, { signal: controller.signal });
        if (!active || controller.signal.aborted) return;

        setForm(data.form);
        setReadyFormId(params.formId);
        setLoading(false);
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setThumbnailError(
          error.response?.data?.message || error.message ||
            "Thumbnail gagal dibuat. Silakan coba lagi."
        );
        setLoading(false);
      }
    };

    fetchForm();
    return () => {
      active = false;
      controller.abort();
    };
  }, [params.formId, router, retryAttempt]);

  if (thumbnailError) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-gray-100 p-6 text-center">
        <p role="alert" className="text-red-600">{thumbnailError}</p>
        <Button onClick={() => {
          setLoading(true);
          setThumbnailError("");
          setRetryAttempt((attempt) => attempt + 1);
        }}>
          Coba Lagi
        </Button>
      </main>
    );
  }

  if (loading || !form || readyFormId !== params.formId) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gray-100 p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p>Menyiapkan thumbnail...</p>
      </main>
    );
  }

  const invitationUrl =
    form.linkUndangan ||
    (form.slug
      ? `${process.env.NEXT_PUBLIC_LINK_UNDANGAN}/${form.slug}`
      : null);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 px-4 py-8">
      <Toaster className="z-50" />
      <section className="relative flex w-full max-w-lg flex-col items-center bg-white px-6 py-10 text-center shadow-lg sm:rounded-lg">
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="absolute left-4 top-4"
          title="Kembali ke atur foto"
        >
          <Link
            href={appendFormQuery(`/forms/aqiqah-khitan/${params.formId}/atur-foto`, searchParams)}
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="sr-only">Kembali ke atur foto</span>
          </Link>
        </Button>

        <Image
          src="/images/success-form.gif"
          alt="Foto berhasil disimpan"
          width={112}
          height={112}
          priority
        />

        <h1 className="mt-4 text-2xl font-bold text-gray-900">
          Foto Berhasil Disimpan
        </h1>
        <ResellerBrandBanner brand={brand} loading={brandLoading} error={brandError} />
        <p className="mt-2 max-w-sm text-sm leading-6 text-gray-600">
          {brandLoading || brandError
            ? `Terima kasih. Pesanan dengan ID ${form.id} berhasil disimpan.`
            : isReseller || adminPhone
              ? Number(form.isPaid) === 1
                ? "Terima kasih. Undangan Anda sudah aktif."
                : "Silakan hubungi admin untuk mengaktifkan undangan Anda."
              : `Terima kasih. Pesanan dengan ID ${form.id} akan diproses setelah pembayaran dikirim.`}
        </p>

        <div className="mt-7 grid w-full gap-3">
          {invitationUrl && (
            <Button asChild variant="outline" className="w-full">
              <Link href={invitationUrl} target="_blank">
                <ExternalLink className="mr-2 h-5 w-5" />
                Link Undangan
              </Link>
            </Button>
          )}

          <PaymentModalAk formId={params.formId} isPaid={form.isPaid} />

          <Button asChild className="w-full bg-gray-700 hover:bg-gray-800">
            <Link
              href={appendFormQuery(`/forms/aqiqah-khitan/${params.formId}/atur-foto/success/result`, searchParams)}
            >
              <Images className="mr-2 h-5 w-5" />
              {form.isPaid === 1 ? "Lihat Foto" : "Lihat dan Edit Foto"}
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
