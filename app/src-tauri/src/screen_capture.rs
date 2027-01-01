use windows::Win32::{
    Graphics::Gdi::{
        BitBlt, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC,
        GetDIBits, ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS,
        HBITMAP, HDC, SRCCOPY,
    },
    UI::WindowsAndMessaging::{GetSystemMetrics, SM_CXSCREEN, SM_CYSCREEN},
};

pub struct CapturedFrame {
    pub bgra_bytes: Vec<u8>,
    pub width: i32,
    pub height: i32,
    pub screen_width: i32,
    pub screen_height: i32,
}

/// Captures the dialogue / subtitle region at the bottom-center of the screen
pub fn capture_subtitle_region(
    x_percent: f32, // e.g. 0.20
    y_percent: f32, // e.g. 0.72
    w_percent: f32, // e.g. 0.60
    h_percent: f32, // e.g. 0.20
) -> Result<CapturedFrame, String> {
    unsafe {
        let screen_width = GetSystemMetrics(SM_CXSCREEN);
        let screen_height = GetSystemMetrics(SM_CYSCREEN);

        if screen_width <= 0 || screen_height <= 0 {
            return Err("Invalid screen metrics".to_string());
        }

        let capture_x = (screen_width as f32 * x_percent) as i32;
        let capture_y = (screen_height as f32 * y_percent) as i32;
        let capture_w = (screen_width as f32 * w_percent) as i32;
        let capture_h = (screen_height as f32 * h_percent) as i32;

        let screen_dc: HDC = GetDC(None);
        if screen_dc.0.is_null() {
            return Err("Failed to get screen DC".to_string());
        }

        let mem_dc: HDC = CreateCompatibleDC(Some(screen_dc));
        if mem_dc.0.is_null() {
            ReleaseDC(None, screen_dc);
            return Err("Failed to create memory DC".to_string());
        }

        let h_bitmap: HBITMAP = CreateCompatibleBitmap(screen_dc, capture_w, capture_h);
        if h_bitmap.0.is_null() {
            let _ = DeleteDC(mem_dc);
            ReleaseDC(None, screen_dc);
            return Err("Failed to create compatible bitmap".to_string());
        }

        let old_obj = SelectObject(mem_dc, h_bitmap.into());

        // Blit from screen to memory DC
        let blt_res = BitBlt(
            mem_dc,
            0,
            0,
            capture_w,
            capture_h,
            Some(screen_dc),
            capture_x,
            capture_y,
            SRCCOPY,
        );

        if blt_res.is_err() {
            SelectObject(mem_dc, old_obj);
            let _ = DeleteObject(h_bitmap.into());
            let _ = DeleteDC(mem_dc);
            ReleaseDC(None, screen_dc);
            return Err("BitBlt failed".to_string());
        }

        // Setup BITMAPINFO to extract BGRA 32-bit pixels (top-down with negative height)
        let mut bmi = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: capture_w,
                biHeight: -capture_h, // negative for top-down DIB
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB.0,
                biSizeImage: (capture_w * capture_h * 4) as u32,
                biXPelsPerMeter: 0,
                biYPelsPerMeter: 0,
                biClrUsed: 0,
                biClrImportant: 0,
            },
            bmiColors: [windows::Win32::Graphics::Gdi::RGBQUAD {
                rgbBlue: 0,
                rgbGreen: 0,
                rgbRed: 0,
                rgbReserved: 0,
            }; 1],
        };

        let mut buffer = vec![0u8; (capture_w * capture_h * 4) as usize];

        let scan_lines = GetDIBits(
            mem_dc,
            h_bitmap,
            0,
            capture_h as u32,
            Some(buffer.as_mut_ptr() as *mut _),
            &mut bmi,
            DIB_RGB_COLORS,
        );

        // Cleanup GDI objects
        SelectObject(mem_dc, old_obj);
        let _ = DeleteObject(h_bitmap.into());
        let _ = DeleteDC(mem_dc);
        ReleaseDC(None, screen_dc);

        if scan_lines == 0 {
            return Err("GetDIBits failed".to_string());
        }

        Ok(CapturedFrame {
            bgra_bytes: buffer,
            width: capture_w,
            height: capture_h,
            screen_width,
            screen_height,
        })
    }
}
