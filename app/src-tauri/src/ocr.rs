use windows::{
    core::HSTRING,
    Globalization::Language,
    Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap},
    Media::Ocr::OcrEngine,
    Storage::Streams::DataWriter,
};

pub struct NativeOcr {
    engine: OcrEngine,
}

impl NativeOcr {
    pub fn new() -> Result<Self, String> {
        let lang = Language::CreateLanguage(&HSTRING::from("en-US"))
            .map_err(|e| format!("Failed to create language: {:?}", e))?;

        let engine = if OcrEngine::IsLanguageSupported(&lang).unwrap_or(false) {
            OcrEngine::TryCreateFromLanguage(&lang)
                .map_err(|e| format!("Failed to create OCR engine for en-US: {:?}", e))?
        } else {
            OcrEngine::TryCreateFromUserProfileLanguages()
                .map_err(|e| format!("Failed to create OCR engine from profile: {:?}", e))?
        };

        Ok(Self { engine })
    }

    pub async fn recognize_bgra_pixels(
        &self,
        bgra_bytes: &[u8],
        width: i32,
        height: i32,
    ) -> Result<String, String> {
        let writer = DataWriter::new()
            .map_err(|e| format!("DataWriter create failed: {:?}", e))?;
        writer
            .WriteBytes(bgra_bytes)
            .map_err(|e| format!("WriteBytes failed: {:?}", e))?;
        let buffer = writer
            .DetachBuffer()
            .map_err(|e| format!("DetachBuffer failed: {:?}", e))?;

        let bitmap = SoftwareBitmap::CreateCopyFromBuffer(
            &buffer,
            BitmapPixelFormat::Bgra8,
            width,
            height,
        )
        .map_err(|e| format!("CreateCopyFromBuffer failed: {:?}", e))?;

        let async_op = self
            .engine
            .RecognizeAsync(&bitmap)
            .map_err(|e| format!("RecognizeAsync failed: {:?}", e))?;

        let result = async_op
            .await
            .map_err(|e| format!("OcrResult await failed: {:?}", e))?;

        let text = result
            .Text()
            .map_err(|e| format!("OcrResult Text() failed: {:?}", e))?;

        Ok(text.to_string())
    }
}
