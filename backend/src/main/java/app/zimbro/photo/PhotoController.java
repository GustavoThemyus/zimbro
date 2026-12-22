package app.zimbro.photo;

import app.zimbro.config.ApiException;
import app.zimbro.config.CurrentUser;
import java.io.IOException;
import java.time.Duration;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/me/photo")
public class PhotoController {
    private final UserPhotoRepository photos;

    public PhotoController(UserPhotoRepository photos) { this.photos = photos; }

    @GetMapping
    public ResponseEntity<byte[]> get(@AuthenticationPrincipal Jwt jwt) {
        return photos.findById(CurrentUser.id(jwt))
                .map(p -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(p.getContentType()))
                        .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePrivate())
                        .eTag("\"" + p.getUpdatedAt().toEpochMilli() + "\"")
                        .body(p.getContent()))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public void put(@AuthenticationPrincipal Jwt jwt, @RequestParam("file") MultipartFile file) throws IOException {
        if (file.getSize() > ImageSniffer.MAX_BYTES) throw ApiException.badRequest("photo_too_large", "Image too large");
        byte[] bytes = file.getBytes();
        String type = ImageSniffer.detect(bytes);
        if (type == null) throw ApiException.badRequest("photo_invalid", "Unsupported image");
        UUID id = CurrentUser.id(jwt);
        photos.findById(id).ifPresentOrElse(p -> p.replace(bytes, type), () -> photos.save(new UserPhoto(id, bytes, type)));
    }

    @DeleteMapping
    @Transactional
    public void delete(@AuthenticationPrincipal Jwt jwt) {
        photos.deleteById(CurrentUser.id(jwt));
    }
}
