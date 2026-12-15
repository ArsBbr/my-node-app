-- ============================================================
-- Задание 1. Хранимая процедура повышения нагрузки кафедры
-- Вариант 1: «Деканат», группа 478
-- ============================================================

USE [Деканат];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.ПовыситьНагрузкуКафедры
    @НазваниеКафедры NVARCHAR(200),
    @Процент         DECIMAL(9, 2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @НазваниеКафедры IS NULL OR LTRIM(RTRIM(@НазваниеКафедры)) = N''
    BEGIN
        ;THROW 50001, N'Название кафедры не может быть пустым.', 1;
    END

    IF @Процент IS NULL OR @Процент <= 0
    BEGIN
        ;THROW 50002, N'Процент повышения должен быть больше нуля.', 1;
    END

    DECLARE @ID_Кафедры INT =
        (SELECT [ID] FROM dbo.[Кафедры] WHERE [Название] = @НазваниеКафедры);

    IF @ID_Кафедры IS NULL
    BEGIN
        ;THROW 50003, N'Кафедра с указанным названием не найдена.', 1;
    END

    IF NOT EXISTS
    (
        SELECT 1
        FROM dbo.[Дисциплины]
        WHERE [ID_Кафедры] = @ID_Кафедры
    )
    BEGIN
        PRINT N'У кафедры нет дисциплин.';
        RETURN 0;
    END

    DECLARE @Было INT =
    (
        SELECT SUM([Часы])
        FROM dbo.[Дисциплины]
        WHERE [ID_Кафедры] = @ID_Кафедры
          AND [Часы] IS NOT NULL
    );

    IF @Было IS NULL
    BEGIN
        PRINT N'У дисциплин кафедры не задано количество часов.';
        RETURN 0;
    END

    UPDATE dbo.[Дисциплины]
    SET [Часы] = CEILING([Часы] * (1 + @Процент / 100.0))
    WHERE [ID_Кафедры] = @ID_Кафедры
      AND [Часы] IS NOT NULL;

    DECLARE @Строк INT = @@ROWCOUNT;

    DECLARE @Стало INT =
    (
        SELECT SUM([Часы])
        FROM dbo.[Дисциплины]
        WHERE [ID_Кафедры] = @ID_Кафедры
          AND [Часы] IS NOT NULL
    );

    PRINT CONCAT(N'Кафедра: ', @НазваниеКафедры);
    PRINT CONCAT(N'Процент повышения: ', @Процент, N'%');
    PRINT CONCAT(N'Часов было: ', @Было, N', стало: ', @Стало);
    PRINT CONCAT(N'Обновлено дисциплин: ', @Строк);

    RETURN @Строк;
END;
GO

-- ------------------------------------------------------------
-- Демонстрация: до и после повышения нагрузки на 25%
-- ------------------------------------------------------------
PRINT N'=== Задание 1. До повышения ===';

SELECT
    d.[ID],
    d.[Шифр],
    d.[Название],
    d.[Часы],
    N'478' AS [Группа]
FROM dbo.[Дисциплины] AS d
JOIN dbo.[Кафедры] AS k ON k.[ID] = d.[ID_Кафедры]
WHERE k.[Название] = N'Информатика'
ORDER BY d.[ID];
GO

DECLARE @КодВозврата INT;

EXEC @КодВозврата = dbo.ПовыситьНагрузкуКафедры
    @НазваниеКафедры = N'Информатика',
    @Процент = 25;

SELECT
    @КодВозврата AS [ВозвращённыйКод],
    N'478' AS [Группа];
GO

PRINT N'=== Задание 1. После повышения ===';

SELECT
    d.[ID],
    d.[Шифр],
    d.[Название],
    d.[Часы],
    N'478' AS [Группа]
FROM dbo.[Дисциплины] AS d
JOIN dbo.[Кафедры] AS k ON k.[ID] = d.[ID_Кафедры]
WHERE k.[Название] = N'Информатика'
ORDER BY d.[ID];
GO
