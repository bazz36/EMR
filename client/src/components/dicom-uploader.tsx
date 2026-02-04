import { useState, useRef, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { 
  Upload, 
  FolderOpen, 
  X, 
  Image as ImageIcon, 
  FileImage,
  Loader2,
  CheckCircle2,
  AlertCircle
} from "lucide-react";

interface DicomUploaderProps {
  patientId: string;
  patientName: string;
  onUploadComplete?: () => void;
  onCancel?: () => void;
}

interface FileWithPreview {
  file: File;
  preview?: string;
  status: 'pending' | 'processing' | 'done' | 'error';
}

const MODALITY_OPTIONS = [
  { value: 'XR', label: 'X-Ray (XR)' },
  { value: 'MR', label: 'MRI (MR)' },
  { value: 'CT', label: 'CT Scan' },
  { value: 'US', label: 'Ultrasound (US)' },
  { value: 'CR', label: 'Computed Radiography (CR)' },
  { value: 'DX', label: 'Digital Radiography (DX)' },
  { value: 'NM', label: 'Nuclear Medicine' },
  { value: 'PT', label: 'PET Scan' },
  { value: 'MG', label: 'Mammography' },
  { value: 'RF', label: 'Fluoroscopy' },
  { value: 'OT', label: 'Other' },
];

const BODY_PART_OPTIONS = [
  { value: 'Knee', label: 'Knee' },
  { value: 'Shoulder', label: 'Shoulder' },
  { value: 'Hip', label: 'Hip' },
  { value: 'Spine - Cervical', label: 'Spine - Cervical' },
  { value: 'Spine - Thoracic', label: 'Spine - Thoracic' },
  { value: 'Spine - Lumbar', label: 'Spine - Lumbar' },
  { value: 'Ankle', label: 'Ankle' },
  { value: 'Foot', label: 'Foot' },
  { value: 'Wrist', label: 'Wrist' },
  { value: 'Hand', label: 'Hand' },
  { value: 'Elbow', label: 'Elbow' },
  { value: 'Pelvis', label: 'Pelvis' },
  { value: 'Chest', label: 'Chest' },
  { value: 'Head', label: 'Head' },
  { value: 'Neck', label: 'Neck' },
  { value: 'Full Body', label: 'Full Body' },
  { value: 'Other', label: 'Other' },
];

const LATERALITY_OPTIONS = [
  { value: 'Left', label: 'Left' },
  { value: 'Right', label: 'Right' },
  { value: 'Bilateral', label: 'Bilateral' },
  { value: 'N/A', label: 'Not Applicable' },
];

export default function DicomUploader({ 
  patientId, 
  patientName, 
  onUploadComplete,
  onCancel 
}: DicomUploaderProps) {
  const [files, setFiles] = useState<FileWithPreview[]>([]);
  const [modality, setModality] = useState('');
  const [bodyPart, setBodyPart] = useState('');
  const [laterality, setLaterality] = useState('');
  const [studyDate, setStudyDate] = useState(new Date().toISOString().split('T')[0]);
  const [studyDescription, setStudyDescription] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [referringPhysician, setReferringPhysician] = useState('');
  const [notes, setNotes] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (studyData: any) => {
      const response = await apiRequest("POST", `/api/patients/${patientId}/dicom-studies`, studyData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/dicom-studies`] });
      toast({
        title: "Upload Complete",
        description: `Successfully uploaded ${files.length} image(s) for ${patientName}`,
      });
      onUploadComplete?.();
    },
    onError: (error: any) => {
      toast({
        title: "Upload Failed",
        description: error.message || "Failed to upload images",
        variant: "destructive",
      });
    }
  });

  const handleFileSelect = useCallback((selectedFiles: FileList | null) => {
    if (!selectedFiles) return;

    const validFiles: FileWithPreview[] = [];
    const allowedTypes = ['application/dicom', 'image/png', 'image/jpeg', 'image/jpg', 'image/bmp', 'image/tiff'];
    
    Array.from(selectedFiles).forEach(file => {
      const ext = file.name.toLowerCase().split('.').pop();
      const isDicom = ext === 'dcm' || ext === 'dicom' || !file.name.includes('.');
      const isImage = allowedTypes.includes(file.type) || ['png', 'jpg', 'jpeg', 'bmp', 'tiff'].includes(ext || '');
      
      if (isDicom || isImage) {
        validFiles.push({ file, status: 'pending' });
      }
    });

    if (validFiles.length === 0) {
      toast({
        title: "Invalid Files",
        description: "Please select DICOM files (.dcm) or image files (PNG, JPEG, BMP, TIFF)",
        variant: "destructive",
      });
      return;
    }

    setFiles(prev => [...prev, ...validFiles]);
  }, [toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  }, [handleFileSelect]);

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const processAndUpload = async () => {
    if (files.length === 0 || !modality) {
      toast({
        title: "Missing Information",
        description: "Please select at least one file and choose a modality",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    setUploadProgress(0);

    try {
      const imageDataArray: { fileName: string; imageData: string; metadata: any }[] = [];
      
      for (let i = 0; i < files.length; i++) {
        const fileItem = files[i];
        setFiles(prev => prev.map((f, idx) => 
          idx === i ? { ...f, status: 'processing' } : f
        ));

        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result);
          };
          reader.onerror = reject;
          reader.readAsDataURL(fileItem.file);
        });

        imageDataArray.push({
          fileName: fileItem.file.name,
          imageData: base64,
          metadata: {
            fileSize: fileItem.file.size,
          }
        });

        setFiles(prev => prev.map((f, idx) => 
          idx === i ? { ...f, status: 'done' } : f
        ));
        setUploadProgress(((i + 1) / files.length) * 100);
      }

      await uploadMutation.mutateAsync({
        modality,
        bodyPart,
        laterality,
        studyDate,
        studyDescription: studyDescription || `${modality} - ${bodyPart || 'Unknown'} - ${studyDate}`,
        institutionName,
        referringPhysician,
        notes,
        images: imageDataArray,
      });

    } catch (error) {
      console.error('Upload error:', error);
      toast({
        title: "Processing Error",
        description: "Failed to process files for upload",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Card className="border-2 border-indigo-200">
      <CardHeader className="bg-gradient-to-r from-indigo-50 to-violet-50">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-indigo-700">
              <Upload className="h-5 w-5" />
              Upload Medical Images
            </CardTitle>
            <CardDescription>
              Upload DICOM images from CD or local files for {patientName}
            </CardDescription>
          </div>
          {onCancel && (
            <Button variant="ghost" size="icon" onClick={onCancel}>
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        <div
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
            files.length > 0 ? 'border-indigo-300 bg-indigo-50/50' : 'border-slate-300 hover:border-indigo-400'
          }`}
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".dcm,.dicom,image/*"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files)}
          />
          <input
            ref={folderInputRef}
            type="file"
            multiple
            accept=".dcm,.dicom,image/*"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files)}
            {...({ webkitdirectory: "", directory: "" } as any)}
          />

          <FileImage className="h-12 w-12 text-indigo-400 mx-auto mb-4" />
          <p className="text-slate-600 mb-4">
            Drag and drop DICOM files here, or click to select
          </p>
          <div className="flex gap-3 justify-center">
            <Button 
              variant="outline" 
              onClick={() => fileInputRef.current?.click()}
              className="border-indigo-300 text-indigo-700 hover:bg-indigo-50"
            >
              <ImageIcon className="h-4 w-4 mr-2" />
              Select Files
            </Button>
            <Button 
              variant="outline" 
              onClick={() => folderInputRef.current?.click()}
              className="border-violet-300 text-violet-700 hover:bg-violet-50"
            >
              <FolderOpen className="h-4 w-4 mr-2" />
              Select Folder (CD)
            </Button>
          </div>
        </div>

        {files.length > 0 && (
          <div className="space-y-2">
            <Label className="text-sm font-medium">Selected Files ({files.length})</Label>
            <div className="max-h-40 overflow-y-auto border rounded-lg divide-y">
              {files.map((f, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2 bg-white">
                  <div className="flex items-center gap-2">
                    {f.status === 'pending' && <FileImage className="h-4 w-4 text-slate-400" />}
                    {f.status === 'processing' && <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />}
                    {f.status === 'done' && <CheckCircle2 className="h-4 w-4 text-green-500" />}
                    {f.status === 'error' && <AlertCircle className="h-4 w-4 text-red-500" />}
                    <span className="text-sm truncate max-w-[200px]">{f.file.name}</span>
                    <span className="text-xs text-slate-400">
                      ({(f.file.size / 1024).toFixed(1)} KB)
                    </span>
                  </div>
                  {!isProcessing && (
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6" 
                      onClick={() => removeFile(idx)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="modality">Modality *</Label>
            <Select value={modality} onValueChange={setModality}>
              <SelectTrigger>
                <SelectValue placeholder="Select modality..." />
              </SelectTrigger>
              <SelectContent>
                {MODALITY_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bodyPart">Body Part</Label>
            <Select value={bodyPart} onValueChange={setBodyPart}>
              <SelectTrigger>
                <SelectValue placeholder="Select body part..." />
              </SelectTrigger>
              <SelectContent>
                {BODY_PART_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="laterality">Laterality</Label>
            <Select value={laterality} onValueChange={setLaterality}>
              <SelectTrigger>
                <SelectValue placeholder="Select side..." />
              </SelectTrigger>
              <SelectContent>
                {LATERALITY_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="studyDate">Study Date</Label>
            <Input 
              type="date" 
              value={studyDate} 
              onChange={(e) => setStudyDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="studyDescription">Study Description</Label>
          <Input 
            placeholder="e.g., MRI Left Knee - Pre-operative"
            value={studyDescription}
            onChange={(e) => setStudyDescription(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="institution">Institution / Imaging Center</Label>
            <Input 
              placeholder="e.g., Regional Medical Center"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="referringPhysician">Referring Physician</Label>
            <Input 
              placeholder="e.g., Dr. Smith"
              value={referringPhysician}
              onChange={(e) => setReferringPhysician(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea 
            placeholder="Any additional notes about this imaging study..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>

        {isProcessing && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Processing files...</span>
              <span>{uploadProgress.toFixed(0)}%</span>
            </div>
            <Progress value={uploadProgress} className="h-2" />
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t">
          {onCancel && (
            <Button variant="outline" onClick={onCancel} disabled={isProcessing}>
              Cancel
            </Button>
          )}
          <Button 
            onClick={processAndUpload}
            disabled={files.length === 0 || !modality || isProcessing || uploadMutation.isPending}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            {isProcessing || uploadMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Upload {files.length} Image{files.length !== 1 ? 's' : ''}
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
