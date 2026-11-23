package com.elearning.smartflash.data.local.db;

import android.content.Context;

import androidx.room.Database;
import androidx.room.Room;
import androidx.room.RoomDatabase;

/**
 * RoomDB database storing cached flashcard sets, cards, FSRS states, and offline review queues.
 */
@Database(
        entities = {
                OfflineFlashcardSetEntity.class,
                OfflineFlashcardEntity.class,
                OfflineReviewLogEntity.class
        },
        version = 1,
        exportSchema = false
)
public abstract class AppDatabase extends RoomDatabase {

    private static final String DATABASE_NAME = "smartflash_offline.db";
    private static volatile AppDatabase instance;

    public abstract FlashcardDao flashcardDao();

    public abstract OfflineReviewLogDao offlineReviewLogDao();

    public static AppDatabase getInstance(Context context) {
        if (instance == null) {
            synchronized (AppDatabase.class) {
                if (instance == null) {
                    instance = Room.databaseBuilder(
                                    context.getApplicationContext(),
                                    AppDatabase.class,
                                    DATABASE_NAME
                            )
                            .fallbackToDestructiveMigration()
                            .build();
                }
            }
        }
        return instance;
    }
}
