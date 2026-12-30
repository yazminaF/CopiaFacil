package cl.yamifuentes.copiafacil;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.*;

public class Photo extends ContentProvider {

  public boolean onCreate() {
    return true;
  }

  public ParcelFileDescriptor openFile(
    Uri u,
    String mode
  ) throws FileNotFoundException {
    if (!u.getPath().equals("/scan.jpg")) throw new FileNotFoundException();
    return ParcelFileDescriptor.open(
      new File(getContext().getCacheDir(), "scan.jpg"),
      ParcelFileDescriptor.parseMode(mode)
    );
  }

  public String getType(Uri u) {
    return "image/jpeg";
  }

  public Cursor query(Uri u, String[] a, String b, String[] c, String d) {
    if (!"/scan.jpg".equals(u.getPath())) return null;
    String[] names = a != null ? a : new String[]{"_display_name","_size"};
    android.database.MatrixCursor rows=new android.database.MatrixCursor(names);
    android.database.MatrixCursor.RowBuilder row=rows.newRow();
    for(String field:names) {
      if("_size".equals(field)) row.add(new File(getContext().getCacheDir(),"scan.jpg").length());
      else if("_display_name".equals(field)) row.add("scan.jpg");
      else row.add(null);
    }
    return rows;
  }

  public Uri insert(Uri u, ContentValues c) {
    return null;
  }

  public int delete(Uri u, String a, String[] b) {
    return 0;
  }

  public int update(Uri u, ContentValues c, String a, String[] b) {
    return 0;
  }
}
