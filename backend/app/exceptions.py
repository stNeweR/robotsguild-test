class RecordNotFoundError(Exception):
    """Запись с указанным id не найдена."""

    def __init__(self, message: str = "Запись не найдена"):
        super().__init__(message)
        self.message = message
