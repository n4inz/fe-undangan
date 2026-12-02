'use client';
import React, { useState, useEffect } from "react";
import Image from 'next/image';
// import { z } from 'zod';
// import LoadingSpinner from '../components/LoadingSpinner'; // Adjust the path as needed
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { BiCopyAlt, BiDotsVertical, BiImage, BiPencil, BiUserCircle } from "react-icons/bi";
import { DropdownMenuItem } from "@radix-ui/react-dropdown-menu";
import AdditionalEventsModal from "@/components/AdditionalEventsModal";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "@/components/ui/use-toast";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";


// import { BiX } from "react-icons/bi";

const Detail = ({ params }) => {

  const router = useRouter(); // Initialize the router

  const searchParams = useSearchParams()

  const success = searchParams.get('success')

  const [formData, setFormData] = useState({});
  const [listImages, setListImages] = useState([]);
  const [rekeningList, setRekeningList] = useState([]);

  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(null); // Initialize isAdmin

  const [orderImageStatus, setOrderImageStatus] = useState(false);

  const [fileName, setFileName] = useState('');
  const [music, setMusic] = useState([]);

  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isEventsModalOpen, setIsEventsModalOpen] = useState(false);
  const [weddingEvents, setWeddingEvents] = useState([]);


  const fetchData = async () => {
    try {
      const response = await axios.get(process.env.NEXT_PUBLIC_API_URL + `/forms/${params.formId}`, {
        withCredentials: true
      });
      setFormData(response.data.form);
      setIsAdmin(response.data.isAdmin);
      setRekeningList(response.data.form.rekening || []);
      setWeddingEvents(response.data.form.wedding_events || []);

      if (response.data.form.fileZip != null) {
        setFileName(response.data.form.fileZip);
      }
      // console.log("DATA:", response.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const getImageUrl = (row) => {
    return row.images?.fileImage
      ? `${process.env.NEXT_PUBLIC_API_URL}/images/${row.images.fileImage}` // Image from `images` folder
      : row.asset?.file
        ? `${process.env.NEXT_PUBLIC_API_URL}/asset/${row.asset.file}` // Image from `assets` folder
        : ''; // Fallback to empty string if no image is available
  };

  const fetchImage = async () => {
    const response = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/image-order/${params.formId}`, { withCredentials: true });
    setListImages(response.data.images);
    setOrderImageStatus(response.data.order);
    // console.log("TES : ", response.data);
  };

  const downloadFile = async (endpoint) => {
    try {
      const url = `${process.env.NEXT_PUBLIC_API_URL}/${endpoint}/${params.formId}`;
      const downloadTab = window.open('about:blank', '_blank');
      if (!downloadTab) {
        toast({ title: 'Tab unduhan diblokir', description: 'Izinkan pop-up untuk halaman ini lalu coba kembali.', variant: 'destructive' });
        return;
      }

      downloadTab.opener = null;
      downloadTab.location.href = url;
      window.setTimeout(() => downloadTab.close(), 5000);
    } catch (error) {
      console.error('Download error:', error);
      toast({ title: 'Gagal memulai unduhan', description: 'Silakan periksa koneksi lalu coba kembali.', variant: 'destructive' });
    }
  };
  const downloadImage = () => downloadFile('download-images');
  const downloadZip = () => downloadFile('download-zip');

  const handleDuplicate = async (formId, phoneNumber) => {
    try {
      setIsDuplicating(true); // tampilkan overlay

      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/forms/${formId}/${phoneNumber}/duplicate-by-admin`,
        {}, // body kosong, jika API tidak butuh data tambahan
        {
          withCredentials: true, // ini harus di parameter ke-3, bukan di body
        }
      );

      toast({
        title: "Berhasil",
        description: "Undangan berhasil diduplikat.",
      });

    } catch (error) {
      console.error("Error duplicating form:", error.response?.data || error.message);
      toast({
        title: "Gagal",
        description: error.response?.data?.message || "Gagal menduplikat undangan.",
        variant: "destructive",
      });
    } finally {
      setIsDuplicating(false); // sembunyikan overlay
    }
  };


  useEffect(() => {
    fetchData();
    fetchImage()
  }, []);

  useEffect(() => {
    console.log("ListImages:", listImages)
  }, [listImages]);

  useEffect(() => {
    if (success === 'true') {
      toast({
        description: "Form Data Updated."
      });
      // Replace URL to remove the success parameter
      const url = new URL(window.location);
      url.searchParams.delete('success');
      router.replace(url.toString(), { scroll: false });
    }

  }, [success, router]);

  return (
    <>
      <div className="h-10 bg-white border-b w-full"></div>
      <div className="flex min-h-screen mx-4">
        {/* Sidebar */}
        <div className="fixed md:relative z-40 w-64 h-full bg-gray-800 md:block hidden">
          {/* <Sidebar /> */}
        </div>

        {/* Main Content */}
        <div className="flex flex-col flex-grow w-full md:pl-24">
          <div className="flex items-center justify-between p-4">
            <div>
              Detail : ID {params.formId}
            </div>
            {isAdmin === 1 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="ml-4 cursor-pointer p-1 hover:bg-gray-100 rounded transition-colors duration-150">
                    <BiDotsVertical className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent className="w-56 rounded-lg border border-gray-100 bg-white shadow-md">
                  {/* Edit */}
                  <DropdownMenuItem
                    onClick={() => router.push(`/admin/detail/${params.formId}/edit`)}
                    className="cursor-pointer px-3 py-2 flex items-center rounded-md transition-colors duration-150 hover:bg-gray-100"
                  >
                    <BiPencil className="mr-2 h-4 w-4 text-gray-600" />
                    <span>Edit</span>
                  </DropdownMenuItem>

                  {/* Edit Foto */}
                  <DropdownMenuItem
                    onClick={() => {
                      const base = formData?.uuid
                        ? `/admin/detail/${formData.uuid}/edit/${formData.nomorWa}?id=${formData.id}`
                        : `/admin/detail/${formData.id}/edit/${formData.nomorWa}`;

                      router.push(base);
                    }}
                    className="cursor-pointer px-3 py-2 flex items-center rounded-md transition-colors duration-150 hover:bg-gray-100"
                  >
                    <BiImage className="mr-2 h-4 w-4 text-gray-600" />
                    <span>Edit Foto</span>
                  </DropdownMenuItem>


                  {/* Duplikat */}
                  {formData?.isPaid === 1 && (
                    <DropdownMenuItem
                      onSelect={(e) => {
                        e.preventDefault();
                        setIsDuplicating(true);
                      }}
                      className="cursor-pointer px-3 py-2 flex items-center rounded-md transition-colors duration-150 hover:bg-gray-100"
                    >
                      <BiCopyAlt className="mr-2 h-4 w-4 text-gray-600" />
                      <span>Duplikat Undangan</span>
                    </DropdownMenuItem>
                  )}

                  {/* Panel User */}
                  <DropdownMenuItem
                    onClick={() =>
                      window.open(
                        `/forms/${formData?.uuid ?? params.formId}/${formData?.nomorWa ?? ""}/atur-foto/success`,
                        "_blank"
                      )
                    }
                    className="cursor-pointer px-3 py-2 flex items-center rounded-md transition-colors duration-150 hover:bg-gray-100"
                  >
                    <BiUserCircle className="mr-2 h-4 w-4 text-gray-600" />
                    <span>Panel User</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {/* AlertDialog dipindahkan ke luar */}
            {formData?.isPaid === 1 && (
              <AlertDialog open={isDuplicating} onOpenChange={setIsDuplicating}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Konfirmasi Duplikat</AlertDialogTitle>
                    <AlertDialogDescription>
                      Apakah Anda yakin ingin menduplikat undangan ini?
                      Data undangan akan disalin dan dibuat versi baru.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setIsDuplicating(false)}>
                      Batal
                    </AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => handleDuplicate(params.formId, formData.nomorWa)}
                      className="bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      Ya, Duplikat
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>

          {isAdmin === 1 && ( // Show only if isAdmin is 1
            <>
              <div className="mb-4">
                <label className="block text-gray-700">Email Customer<span className='text-red-500'>*</span></label>
                <Input
                  type="text"
                  name="email"
                  value={formData.customer?.email}
                  className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
                  inputMode="numeric"
                />
              </div>
              <div className="mb-4">
                <label className="block text-gray-700">Nomor Whatsapp Customer<span className='text-red-500'>*</span></label>
                <Input
                  type="text"
                  name="nomorWa"
                  value={formData.nomorWa}
                  className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
                  inputMode="numeric"
                />
              </div>
            </>
          )}
          <div className="mb-4">
            <label className="block text-gray-700">Nama Customer <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="name"
              value={formData.name}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          {/* Mempelai Pria */}
          <div className="mb-4">
            <label className="block text-gray-700">Nama Lengkap Mempelai Pria
              <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="namaLengkapPria"
              value={formData.namaLengkapPria}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Nama Panggilan Mempelai Pria
              <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="namaPanggilanPria"
              value={formData.namaPanggilanPria}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Nama Orang Tua Mempelai Pria<span className='text-red-500'>*</span>
              <br></br>Ex: Bapak Rozan Dan Ibu Marlina
            </label>
            <Input
              type="text"
              name="namaOrtuPria"
              value={formData.namaOrtuPria}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Tempat Lahir Mempelai Pria
              <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="tempatLahirPria"
              value={formData.tempatLahirPria}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Tanggal Lahir Mempelai Pria <span className='text-red-500'>*</span></label>
            <input
              type="date"
              name="tglLahirPria"
              value={formData.tglLahirPria}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Anak Ke Berapa (Mempelai Pria)
              <br />
              Ex: Pertama, Kedua, Bungsu, Sulung, dan lain-lain
            </label>
            <Input
              type="text"
              name="anakKeberapaPria"
              value={formData.anakKeberapaPria}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Alamat (Mempelai Pria)
            </label>
            <Input
              type="text"
              name="alamatPria"
              value={formData.alamatPria}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          {/* Mempelai Wanita */}
          <div className="mb-4">
            <label className="block text-gray-700">Nama Lengkap Mempelai Wanita
              <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="namaLengkapWanita"
              value={formData.namaLengkapWanita}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Nama Panggilan Mempelai Wanita
              <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="namaPanggilanWanita"
              value={formData.namaPanggilanWanita}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Nama Orang Tua Mempelai Wanita<span className='text-red-500'>*</span>
              <br></br>Ex: Bapak Rozan Dan Ibu Marlina
            </label>
            <Input
              type="text"
              name="namaOrtuWanita"
              value={formData.namaOrtuWanita}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Tempat Lahir Mempelai Wanita
              <span className='text-red-500'>*</span></label>
            <Input
              type="text"
              name="tempatLahirWanita"
              value={formData.tempatLahirWanita}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Tanggal Lahir Mempelai Wanita <span className='text-red-500'>*</span></label>
            <input
              type="date"
              name="tglLahirWanita"
              value={formData.tglLahirWanita}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Anak Ke Berapa (Mempelai Wanita)
              <br />
              Ex: Pertama, Kedua, Bungsu, Sulung, dan lain-lain
            </label>
            <Input
              type="text"
              name="anakKeberapaWanita"
              value={formData.anakKeberapaWanita}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Alamat (Mempelai Wanita)
            </label>
            <Input
              type="text"
              name="alamatWanita"
              value={formData.alamatWanita}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          {/* Acara */}
          <div className="mb-4">
            <label className="block text-gray-700">
              Judul Acara 1
              <br></br>
              Ex: Akad Nikah / Pemberkatan
            </label>
            <input
              type="text"
              name="judulAcara1"
              value={formData.judulAcara1}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Tanggal dan Jam Acara (Akad / Pemberkatan )
              <span className='text-red-500'>*</span>
            </label>
            <input
              type="date"
              name="datetimeAkad"
              value={formData.datetimeAkad}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Jam Acara Akad
              <span className='text-red-500'>*</span>
              <br></br>
              Ex: 12.00 WIB - Selesai
            </label>
            <input
              type="text"
              name="timeAkad"
              value={formData.timeAkad}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Judul Acara 2
              <br></br>
              Ex: Resepsi / Pesta
            </label>
            <input
              type="text"
              name="judulAcara2"
              value={formData.judulAcara2}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Tanggal Acara Resepsi
              <span className='text-red-500'>*</span>
            </label>
            <input
              type="date"
              name="datetimeResepsi"
              value={formData.datetimeResepsi}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Jam Acara Resepsi
              <span className='text-red-500'>*</span>
              <br></br>
              Ex: 12.00 WIB - Selesai
            </label>
            <input
              type="text"
              name="timeResepsi"
              value={formData.timeResepsi}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Alamat Acara Akad/Pemberkatan (Alamat)<span className='text-red-500'>*</span>
              <br></br>
              Ex: Jl Jambu  Selatan No 123
            </label>
            <Input
              type="text"
              name="alamatAkad"
              value={formData.alamatAkad}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Alamat Acara Resepsi (Alamat)<span className='text-red-500'>*</span>
              <br></br>
              Ex: Jl Jambu  Selatan No 123
            </label>
            <Input
              type="text"
              name="alamatResepsi"
              value={formData.alamatResepsi}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Tempat Acara Akad/Pemberkatan
              <span className='text-red-500'>*</span>
            </label>

            <Input
              type="text"
              name="linkSherlokAkad"
              value={formData.opsiAkad}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />

            {/* {errors.alamatResepsi && <p className="text-red-500 text-sm mt-1">{errors.alamatResepsi}</p>} */}
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">
              Tempat Acara Resepsi
              <span className='text-red-500'>*</span>
            </label>

            <Input
              type="text"
              name="linkSherlokAkad"
              value={formData.opsiResepsi}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
            {/* {errors.alamatResepsi && <p className="text-red-500 text-sm mt-1">{errors.alamatResepsi}</p>} */}
          </div>

          <div className="mb-6 p-4 border-2 border-dashed border-blue-200 rounded-xl bg-blue-50/30">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-blue-900">Acara Tambahan</h4>
                <p className="text-xs text-blue-700">Pengajian, Siraman, Unduh Mantu, dll.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="bg-white border-blue-500 text-blue-600 hover:bg-blue-50 shadow-sm"
                onClick={() => setIsEventsModalOpen(true)}
              >
                {weddingEvents.length > 0 && weddingEvents[0].nama ? 'Lihat Detail Acara' : 'Belum Ada Acara'}
              </Button>
            </div>
            {weddingEvents.length > 0 && weddingEvents[0].nama && (
              <div className="mt-3 flex flex-wrap gap-2">
                {weddingEvents.map((ev, i) => ev.nama && (
                  <span key={i} className="text-[10px] bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">
                    {ev.nama}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Mauskkan Nama Provinsi
              <br></br>
              Ex: DKI Jakarta
            </label>
            <Input
              type="text"
              name="provinsi"
              value={formData.provinsi}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Mauskkan Nama Kota / Kabupaten
              <br></br>
              Ex: Jakarta Pusat
            </label>
            <Input
              type="text"
              name="kota"
              value={formData.kota}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>

          {/* OPTIONAL */}
          <div className="mb-4">
            <label className="block text-gray-700">
              Link Live streaming (YT)
            </label>
            <Input
              type="text"
              name="liveYt"
              value={formData.liveYt}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />

          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Username Instagram (Pria)
            </label>
            <Input
              type="text"
              name="usernameIgPria"
              value={formData.usernameIgPria}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Username Instagram (Wanita)
            </label>
            <Input
              type="text"
              name="usernameIgWanita"
              value={formData.usernameIgWanita}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Pilih Model Rekening
            </label>
            <Input
              type="text"
              name="rekeningStyle"
              value={formData.rekeningStyle}
              // onChange={(e) => handleChange(e, index)}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
              placeholder={`Nama Bank a/n Nasabah`}
            />
          </div>
          {rekeningList.map((rekening, index) => (
            <div
              key={index}
              className="mb-4 relative border border-gray-300 rounded-lg p-4"
            >
              {/* Show Close Button for Second Input and Beyond */}
              {/* {index > 0 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRekening(index)}
                        className="absolute top-2 right-2 text-red-500 hover:text-red-700"
                        title="Hapus Rekening"
                      >
                        ✖
                      </button>
                    )} */}
              <Image
                src={`${process.env.NEXT_PUBLIC_API_URL}/images/${rekening.icon}`}
                alt={rekening.name}
                width={64}
                height={64}
                className="mr-2"
              />
              <label className="block text-gray-700">
                Nama Rekening {index + 1}
              </label>
              <Input
                type="text"
                name="namaRekening"
                value={rekening.namaRekening}
                // onChange={(e) => handleChange(e, index)}
                className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
                placeholder={`Nama Bank a/n Nasabah`}
              />
              <label className="block text-gray-700 mt-2">
                Nomor Rekening {index + 1}
              </label>
              <Input
                type="text"
                name="noRekening"
                value={rekening.noRekening}
                // onChange={(e) => handleChange(e, index)}
                className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
                placeholder={`012345xxxx`}
              />
            </div>
          ))}

          {/* <div className="mb-4">
            <label className="block text-gray-700">
              Nama Rekening Jika ada tamu ingin kirim hadiah (Nama Bank Dan atas nama rekening)
            </label>
            <Input
              type="text"
              name="namaRekening"
              value={formData.namaRekening}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Nomor Rekening
            </label>
            <Input
              type="text"
              name="noRek"
              value={formData.noRek}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div> */}
          <div className="mb-4">
            <label className="block text-gray-700">
              Alamat Rumah Jika ada Pengiriman Hadiah Dari tamu Undangan
            </label>
            <Input
              type="text"
              name="alamatHadiah"
              value={formData.alamatHadiah}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Ceritakan awal bertemu</label>
            <div className="flex space-x-4">
              <Input
                type="text"
                name="judulCeritaAwal"
                value={formData.judulCeritaAwal}
                className="flex-1"
                placeholder="Judul Cerita Awal"
              />
              <Input
                name="dateCeritaAwal"
                type="month"
                id="month"
                value={formData.dateCeritaAwal}
                className="flex-1"
              />
            </div>
            <Textarea
              name="ceritaAwal"
              value={formData.ceritaAwal}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Ceritakan awal jadian</label>
            <div className="flex space-x-4">
              <Input
                type="text"
                name="judulCeritaJadian"
                value={formData.judulCeritaJadian}
                className="flex-1"
                placeholder="Judul Cerita Komitmen"
              />
              <Input
                name="dateCeritaJadian"
                type="month"
                id="month"
                value={formData.dateCeritaJadian}
                className="flex-1"
              />
            </div>
            <Textarea
              name="ceritaJadian"
              value={formData.ceritaJadian}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Ceritakan awal lamaran</label>
            <div className="flex space-x-4">
              <Input
                type="text"
                name="judulCeritaLamaran"
                value={formData.judulCeritaLamaran}
                className="flex-1"
                placeholder="Judul Cerita Lamaran"
              />
              <Input
                name="dateCeritaLamaran"
                type="month"
                id="month"
                value={formData.dateCeritaLamaran}
                className="flex-1"
              />
            </div>
            <Textarea
              name="ceritaLamaran"
              value={formData.ceritaLamaran}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Link Maps / Sharelok lokasi acara (Akad/Pemberkatan)
            </label>
            <Input
              type="text"
              name="linkSherlokAkad"
              value={formData.linkSherlokAkad}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Link Maps / Sharelok lokasi acara Resepsi
            </label>
            <Input
              type="text"
              name="linkSherlokResepsi"
              value={formData.linkSherlokResepsi}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Link Video Youtube (Gallery)
            </label>
            <Input
              type="text"
              name="linkVideo"
              value={formData.linkVideo}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Posisi Nama Penempatan Tulisan Untuk Mempelai
              <span className='text-red-500'>*</span>
            </label>

            <Input
              type="text"
              name="penempatanTulisan"
              value={formData.penempatanTulisan}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Judul Turut Mengundang 1</label>
            <Input
              type="text"
              name="judulTurutMengundang"
              value={formData.judulTurutMengundang ?? ""}
              readOnly
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Turut Mengundang 1</label>
            <div
              className="quill-rendered-html mt-1 p-2 w-full min-h-[96px] border border-gray-300 rounded-lg bg-gray-50"
              dangerouslySetInnerHTML={{ __html: formData.turutMengundang || "<i>(Belum ada)</i>" }}
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Judul Turut Mengundang 2</label>
            <Input
              type="text"
              name="judulTurutMengundang2"
              value={formData.judulTurutMengundang2 ?? ""}
              readOnly
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Turut Mengundang 2</label>
            <div
              className="quill-rendered-html mt-1 p-2 w-full min-h-[96px] border border-gray-300 rounded-lg bg-gray-50"
              dangerouslySetInnerHTML={{ __html: formData.turutMengundang2 || "<i>(Belum ada)</i>" }}
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Pilih Musik</label>
            <Input
              value={formData.music?.name}
            />
          </div>
          {/* Baris label + tombol, dua kolom rasio 3:2 */}
          <div className="mb-4">
            {/* Kolom‑1: Label (3/5) */}
            <label className="col-span-3 block text-gray-700">
              Sumber Quote
            </label>

            <Input
              type="text"
              name="source"
              value={formData.source}
              // onChange={handleChange}
              className="mb-4"
              placeholder="Sumber Quote..."
            />

            <label className="block text-gray-700 mb-1">Quote</label>
            <div
              className="w-full border border-gray-300 rounded-lg p-2 min-h-[72px]"
              style={{ background: "#fafafa" }}
              dangerouslySetInnerHTML={{ __html: formData.quote || "<i>(Belum ada quote)</i>" }}
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Pilihan Thema Ceknya di{' '}
              <a href='https://sewaundangan.com/#chat_me' target='_blank' rel='noopener noreferrer' className="text-blue-500 hover:underline">
                Sewaundangan.com
              </a>
              <span className='text-red-500'>*</span>
            </label>

            <Input
              type="text"
              name="pilihanTema"
              value={formData.pilihanTema}

              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />

            {/* {errors.alamatResepsi && <p className="text-red-500 text-sm mt-1">{errors.alamatResepsi}</p>} */}
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Quotes ke-2
            </label>
            <Textarea
              type="text"
              name="quoteKe2"
              value={formData.quoteKe2}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Salam Pembuka
            </label>
            <Textarea
              type="text"
              name="salamPembuka"
              value={formData.salamPembuka}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">
              Salam Penutup
            </label>
            <Textarea
              type="text"
              name="salamPenutup"
              value={formData.salamPenutup}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">
              Tanggal tampilan undangan
            </label>
            <input
              type="text"
              name="tglTampilanUndangan"
              value={formData.tglTampilanUndangan}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Tanggal Akad Teks
            </label>
            <Input
              type="text"
              name="datetimeAkadText"
              value={formData.datetimeAkadText}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>
          <div className="mb-4">
            <label className="block text-gray-700">Tanggal Resepsi Teks
            </label>
            <Input
              type="text"
              name="datetimeResepsiText"
              value={formData.datetimeResepsiText}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>

          {/* SUBJUDUL UNDANGAN */}
          <div className="mb-4">
            <label className="block text-gray-700">Subjudul Undangan</label>
            Ex: "The Wedding Of"
            <Input
              type="text"
              name="subjudulUndangan"
              value={formData.subjudulUndangan}
              className="mt-1 p-2 w-full border border-gray-300 rounded-lg"
            />
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">Tampilkan Menu Autoscroll ?</label>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="isFloatingBar"
                checked={
                  formData.payment?.isFloatingBar ??
                  formData.isFloatingBar ??
                  false
                }
              />
              <Label htmlFor="isFloatingBar" className="text-gray-700">
                Ya
              </Label>
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">
              Upload ZIP File (Max 1)
            </label>

            {fileName && (
              <div className="relative max-w-[150px] rounded border border-gray-300 overflow-hidden">
                {/* Remove button */}

                <div className="flex justify-center p-2">
                  <Image
                    src="/images/icon-zip.png"
                    alt="Image description"
                    width={40}
                    height={40}
                    className="rounded-full"
                  />
                </div>
                <div className="px-4 py-2">
                  <p className="text-gray-700 text-xs">
                    {fileName || 'file_name.zip'}
                  </p>
                  {/* Progress bar */}
                  <div className="relative pt-1 text-center">
                    <Button className="text-xs" onClick={() => downloadZip()}>Downlod ZIP</Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mb-4">
            <label className="block text-gray-700">Upload Foto Yang Ingin Di Tampilkan (1)</label>
            <Button onClick={() => downloadImage()}>
              {loading ? (
                <>
                  {/* <ClipLoader size={20} color="#fff" className="inline-block mr-2" /> */}
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Download
                </>
              ) : (
                'Download'
              )}
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            {listImages.map((src, index) => (
              <div key={index} className="flex items-center">
                {orderImageStatus && index % 2 === 0 && (
                  <div className="text-4xl font-bold text-gray-700 mr-4">
                    {Math.floor(index / 2) + 1}
                  </div>
                )}
                <div className="relative h-56 max-w-xs w-full">
                  <Image
                    src={getImageUrl(src)}
                    alt={`Image ${index}`}
                    fill
                    className="rounded-lg border border-gray-300 object-cover"
                    unoptimized
                  />
                  <div className="absolute bottom-0 left-0 w-full bg-black bg-opacity-50 p-2">
                    <p className="text-white text-sm font-bold">{src.partName}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <AdditionalEventsModal
        isOpen={isEventsModalOpen}
        onClose={setIsEventsModalOpen}
        weddingEvents={weddingEvents}
        readOnly={true}
      />
    </>
  );


}

export default Detail;
